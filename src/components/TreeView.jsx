import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useNavigate } from 'react-router-dom';
import { ZoomIn, ZoomOut, Maximize, Users } from 'lucide-react';
import { getAllMembers, getCurrentSpouseId } from '../firestoreService';
import { useGroup } from '../context/GroupContext';

const TreeView = () => {
    const svgRef = useRef(null);
    const wrapperRef = useRef(null);
    const zoomRef = useRef(null);
    const navigate = useNavigate();
    const { activeGroup } = useGroup();
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getAllMembers(activeGroup?.id)
            .then(data => {
                setMembers(data);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to load members:', err);
                setLoading(false);
            });
    }, [activeGroup?.id]);

    useEffect(() => {
        if (loading || !svgRef.current || !wrapperRef.current || members.length === 0) return;

        // Build hierarchy from flat member list
        const memberMap = {};
        members.forEach(m => { memberMap[m.id] = { ...m, children: [] }; });

        // For each spouse pair, decide who is the main tree node and who is
        // the spouse bubble. Rules:
        //   1. If one has parents (descendant) and the other doesn't (in-law),
        //      exclude the in-law → they become a bubble next to the descendant.
        //   2. If both or neither have parents, exclude one arbitrarily.
        // Process each pair exactly once using a sorted pair key.
        const spouseExcluded = new Set();
        const processedPairs = new Set();
        members.forEach(m => {
            const mSpouseId = getCurrentSpouseId(m);
            if (!mSpouseId || !memberMap[mSpouseId]) return;
            const pairKey = [m.id, mSpouseId].sort().join('-');
            if (processedPairs.has(pairKey)) return;
            processedPairs.add(pairKey);

            const spouse = memberMap[mSpouseId];
            const mHasParent = !!(m.fatherId || m.motherId);
            const spouseHasParent = !!(spouse.fatherId || spouse.motherId);

            if (mHasParent && !spouseHasParent) {
                // m is a descendant, spouse is an in-law → exclude spouse
                spouseExcluded.add(mSpouseId);
            } else if (spouseHasParent && !mHasParent) {
                // spouse is a descendant, m is an in-law → exclude m
                spouseExcluded.add(m.id);
            } else {
                // Both or neither have parents → exclude the spouse
                spouseExcluded.add(mSpouseId);
            }
        });

        const roots = [];
        members.forEach(m => {
            const node = memberMap[m.id];

            // Pick the parent that is actually in the tree (not excluded as
            // a spouse bubble). If the only known parent is excluded,
            // redirect to their spouse who IS in the tree.
            let parentId = null;
            if (m.fatherId && memberMap[m.fatherId] && !spouseExcluded.has(m.fatherId)) {
                parentId = m.fatherId;
            } else if (m.motherId && memberMap[m.motherId] && !spouseExcluded.has(m.motherId)) {
                parentId = m.motherId;
            }

            // If no non-excluded parent found, redirect via excluded parent's spouse
            if (!parentId) {
                const excludedParentId = (m.fatherId && memberMap[m.fatherId]) ? m.fatherId
                    : (m.motherId && memberMap[m.motherId]) ? m.motherId : null;
                if (excludedParentId) {
                    const ep = memberMap[excludedParentId];
                    const epSpouseId = getCurrentSpouseId(ep);
                    if (epSpouseId && memberMap[epSpouseId] && !spouseExcluded.has(epSpouseId)) {
                        parentId = epSpouseId;
                    } else {
                        parentId = excludedParentId; // last resort
                    }
                }
            }

            if (parentId) {
                if (!memberMap[parentId].children.find(c => c.id === m.id)) {
                    memberMap[parentId].children.push(node);
                }
            } else if (!spouseExcluded.has(m.id)) {
                roots.push(node);
            }
        });

        // If no roots found, use all members as roots
        const treeRoots = roots.length > 0 ? roots : members.map(m => memberMap[m.id]);

        // Create a virtual root if multiple roots
        let rootData;
        if (treeRoots.length === 1) {
            rootData = treeRoots[0];
        } else {
            rootData = { id: 'virtual-root', firstName: 'Family', lastName: 'Tree', gender: '', children: treeRoots, isVirtualRoot: true };
        }

        const width = wrapperRef.current.clientWidth;
        const height = Math.max(wrapperRef.current.clientHeight, 600);
        const nodeRadius = 40;
        const spouseBubbleRadius = nodeRadius; // same size as main nodes
        const spouseGap = 30;

        // Gender color helper
        function genderColor(gender) {
            if (gender === 'Male') return '#3b82f6';   // blue
            if (gender === 'Female') return '#ec4899';  // pink
            return '#9ca3af';                            // grey
        }

        // Detect dark mode for text colors
        const isDark = document.documentElement.classList.contains('dark');
        const nameColor = isDark ? '#f1f5f9' : '#0f172a';
        const dateColor = isDark ? '#cbd5e1' : '#334155';
        const haloStroke = isDark ? 'rgba(15,23,42,0.85)' : 'rgba(255,255,255,0.9)';

        d3.select(svgRef.current).selectAll("*").remove();

        const svg = d3.select(svgRef.current)
            .attr("width", "100%")
            .attr("height", height)
            .style("background-color", "transparent");

        const g = svg.append("g");

        // Create layered groups: links behind, nodes on top
        const linksGroup = g.append("g").attr("class", "links-layer");
        const nodesGroup = g.append("g").attr("class", "nodes-layer");

        const zoom = d3.zoom()
            .scaleExtent([0.1, 3])
            .on('zoom', (e) => g.attr('transform', e.transform));
        svg.call(zoom);
        zoomRef.current = zoom;

        const root = d3.hierarchy(rootData);

        const treeLayout = d3.tree()
            .nodeSize([220, 200])
            .separation((a, b) => (a.parent === b.parent ? 1.4 : 1.8));

        treeLayout(root);

        // --- Auto-fit: compute bounding box of all nodes + spouse positions ---
        const allNodes = root.descendants().filter(d => !d.data.isVirtualRoot);
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        allNodes.forEach(d => {
            // Account for main node
            minX = Math.min(minX, d.x - nodeRadius - 20);
            maxX = Math.max(maxX, d.x + nodeRadius + 20);
            // Account for spouse bubble to the right
            const dSpouseId = getCurrentSpouseId(d.data);
            if (dSpouseId && members.find(m => m.id === dSpouseId)) {
                maxX = Math.max(maxX, d.x + nodeRadius + spouseGap + spouseBubbleRadius * 2 + 20);
            }
            minY = Math.min(minY, d.y - nodeRadius - 10);
            maxY = Math.max(maxY, d.y + nodeRadius + 65);
        });

        const treeWidth = maxX - minX;
        const treeHeight = maxY - minY;
        const padding = 60;
        const scaleX = (width - padding * 2) / treeWidth;
        const scaleY = (height - padding * 2) / treeHeight;
        const autoScale = Math.min(scaleX, scaleY, 1.2); // cap at 1.2 to avoid overly large
        const centerX = width / 2 - ((minX + maxX) / 2) * autoScale;
        const centerY = padding - minY * autoScale + 20;

        svg.call(zoom.transform, d3.zoomIdentity.translate(centerX, centerY).scale(autoScale));

        // --- Store spouse bubble positions for line drawing ---
        const spousePositions = {};

        // Draw nodes
        const node = nodesGroup.selectAll(".node")
            .data(allNodes)
            .enter()
            .append("g")
            .attr("class", "node")
            .attr("transform", d => `translate(${d.x},${d.y})`)
            .style("cursor", "pointer")
            .on("click", (event, d) => {
                event.stopPropagation();
                navigate(`/profile/${d.data.id}`);
            });

        // Gender-based border
        node.append("circle")
            .attr("r", nodeRadius + 3)
            .attr("fill", "none")
            .attr("stroke", d => genderColor(d.data.gender))
            .attr("stroke-width", 3);

        // Inner circle with light gender tint
        node.append("circle")
            .attr("r", nodeRadius)
            .attr("fill", d => {
                if (d.data.gender === 'Male') return '#eff6ff';
                if (d.data.gender === 'Female') return '#fdf2f8';
                return '#f3f4f6';
            })
            .style("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))");

        // Photo or Initials inside circle
        // Add clipPath defs for each node with an image
        node.each(function (d) {
            if (d.data.imageUrl) {
                const clipId = `clip-${d.data.id}`;
                svg.select('defs').empty() && svg.append('defs');
                const defs = svg.select('defs').node() ? svg.select('defs') : svg.append('defs');
                defs.append('clipPath')
                    .attr('id', clipId)
                    .append('circle')
                    .attr('r', nodeRadius)
                    .attr('cx', 0)
                    .attr('cy', 0);

                d3.select(this).append('image')
                    .attr('xlink:href', d.data.imageUrl)
                    .attr('x', -nodeRadius)
                    .attr('y', -nodeRadius)
                    .attr('width', nodeRadius * 2)
                    .attr('height', nodeRadius * 2)
                    .attr('clip-path', `url(#${clipId})`)
                    .attr('preserveAspectRatio', 'xMidYMid slice');
            } else {
                d3.select(this).append('text')
                    .attr('text-anchor', 'middle')
                    .attr('dy', '0.35em')
                    .attr('font-family', 'Inter')
                    .attr('font-size', '16px')
                    .attr('font-weight', '700')
                    .attr('fill', genderColor(d.data.gender))
                    .text(`${(d.data.firstName || '?')[0]}${(d.data.lastName || '?')[0]}`);
            }
        });

        // Name below
        node.append("text")
            .attr("y", nodeRadius + 20)
            .attr("text-anchor", "middle")
            .attr("font-family", "Inter")
            .attr("font-size", "13px")
            .attr("font-weight", "600")
            .attr("fill", nameColor)
            .style("paint-order", "stroke")
            .style("stroke", haloStroke)
            .style("stroke-width", "4px")
            .style("stroke-linejoin", "round")
            .text(d => `${d.data.firstName || ''} ${d.data.lastName || ''}`);

        // Dates below name
        node.append("text")
            .attr("y", nodeRadius + 35)
            .attr("text-anchor", "middle")
            .attr("font-family", "Inter")
            .attr("font-size", "10px")
            .attr("font-weight", "400")
            .attr("fill", dateColor)
            .style("paint-order", "stroke")
            .style("stroke", haloStroke)
            .style("stroke-width", "3px")
            .style("stroke-linejoin", "round")
            .text(d => d.data.dateOfBirth || '');

        // Occupation below dates
        node.append("text")
            .attr("y", nodeRadius + 48)
            .attr("text-anchor", "middle")
            .attr("font-family", "Inter")
            .attr("font-size", "9px")
            .attr("font-style", "italic")
            .attr("fill", dateColor)
            .style("paint-order", "stroke")
            .style("stroke", haloStroke)
            .style("stroke-width", "3px")
            .style("stroke-linejoin", "round")
            .text(d => {
                const parts = [d.data.designation, d.data.organization].filter(Boolean);
                return parts.join(', ');
            });

        // Draw spouse nodes (same size as main nodes)
        root.descendants().filter(d => !d.data.isVirtualRoot).forEach(d => {
            const dSpouseId = getCurrentSpouseId(d.data);
            if (dSpouseId) {
                const spouseData = members.find(m => m.id === dSpouseId);
                if (!spouseData) return;

                const spouseX = d.x + nodeRadius + spouseGap + spouseBubbleRadius;
                const spouseY = d.y;
                spousePositions[spouseData.id] = { x: spouseX, y: spouseY };

                // Horizontal connector line (marriage line)
                linksGroup.append("line")
                    .attr("x1", d.x + nodeRadius + 3)
                    .attr("y1", d.y)
                    .attr("x2", spouseX - spouseBubbleRadius - 2)
                    .attr("y2", spouseY)
                    .attr("stroke", "#f472b6")
                    .attr("stroke-width", 2)
                    .attr("stroke-dasharray", "6,3");

                // Spouse circle group
                const spouseG = nodesGroup.append("g")
                    .attr("transform", `translate(${spouseX},${spouseY})`)
                    .style("cursor", "pointer")
                    .on("click", (event) => {
                        event.stopPropagation();
                        navigate(`/profile/${spouseData.id}`);
                    });

                spouseG.append("circle")
                    .attr("r", spouseBubbleRadius + 3)
                    .attr("fill", "none")
                    .attr("stroke", genderColor(spouseData.gender))
                    .attr("stroke-width", 3);

                spouseG.append("circle")
                    .attr("r", spouseBubbleRadius)
                    .attr("fill", () => {
                        if (spouseData.gender === 'Male') return '#eff6ff';
                        if (spouseData.gender === 'Female') return '#fdf2f8';
                        return '#f3f4f6';
                    })
                    .style("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))");

                // Photo or Initials for spouse
                if (spouseData.imageUrl) {
                    const clipId = `clip-${spouseData.id}`;
                    const defs = svg.select('defs').node() ? svg.select('defs') : svg.append('defs');
                    defs.append('clipPath')
                        .attr('id', clipId)
                        .append('circle')
                        .attr('r', spouseBubbleRadius)
                        .attr('cx', 0)
                        .attr('cy', 0);

                    spouseG.append('image')
                        .attr('xlink:href', spouseData.imageUrl)
                        .attr('x', -spouseBubbleRadius)
                        .attr('y', -spouseBubbleRadius)
                        .attr('width', spouseBubbleRadius * 2)
                        .attr('height', spouseBubbleRadius * 2)
                        .attr('clip-path', `url(#${clipId})`)
                        .attr('preserveAspectRatio', 'xMidYMid slice');
                } else {
                    spouseG.append('text')
                        .attr('text-anchor', 'middle')
                        .attr('dy', '0.35em')
                        .attr('font-family', 'Inter')
                        .attr('font-size', '16px')
                        .attr('font-weight', '700')
                        .attr('fill', genderColor(spouseData.gender))
                        .text(`${(spouseData.firstName || '?')[0]}${(spouseData.lastName || '?')[0]}`);
                }

                spouseG.append("text")
                    .attr("y", spouseBubbleRadius + 20)
                    .attr("text-anchor", "middle")
                    .attr("font-family", "Inter")
                    .attr("font-size", "13px")
                    .attr("font-weight", "600")
                    .attr("fill", nameColor)
                    .style("paint-order", "stroke")
                    .style("stroke", haloStroke)
                    .style("stroke-width", "4px")
                    .style("stroke-linejoin", "round")
                    .text(`${spouseData.firstName} ${spouseData.lastName}`);

                spouseG.append("text")
                    .attr("y", spouseBubbleRadius + 35)
                    .attr("text-anchor", "middle")
                    .attr("font-family", "Inter")
                    .attr("font-size", "10px")
                    .attr("font-weight", "400")
                    .attr("fill", dateColor)
                    .style("paint-order", "stroke")
                    .style("stroke", haloStroke)
                    .style("stroke-width", "3px")
                    .style("stroke-linejoin", "round")
                    .text(spouseData.dateOfBirth || '');

                // Spouse occupation
                spouseG.append("text")
                    .attr("y", spouseBubbleRadius + 48)
                    .attr("text-anchor", "middle")
                    .attr("font-family", "Inter")
                    .attr("font-size", "9px")
                    .attr("font-style", "italic")
                    .attr("fill", dateColor)
                    .style("paint-order", "stroke")
                    .style("stroke", haloStroke)
                    .style("stroke-width", "3px")
                    .style("stroke-linejoin", "round")
                    .text(() => {
                        const parts = [spouseData.designation, spouseData.organization].filter(Boolean);
                        return parts.join(', ');
                    });
            }
        });

        // Draw parent-child curved lines (one from each parent to each child)
        root.descendants().filter(d => !d.data.isVirtualRoot).forEach(parentNode => {
            if (!parentNode.children) return;

            const pSpouseId = getCurrentSpouseId(parentNode.data);
            const hasSpouse = pSpouseId && members.find(m => m.id === pSpouseId);
            const spousePos = hasSpouse ? spousePositions[pSpouseId] : null;

            parentNode.children.forEach(childNode => {
                const cx = childNode.x;
                const cy = childNode.y - nodeRadius - 5;

                // Line from primary parent
                const p1x = parentNode.x;
                const p1y = parentNode.y + nodeRadius + 5;
                const mid1Y = p1y + (cy - p1y) * 0.5;
                linksGroup.append("path")
                    .attr("d", `M ${p1x} ${p1y} C ${p1x} ${mid1Y}, ${cx} ${mid1Y}, ${cx} ${cy}`)
                    .attr("fill", "none")
                    .attr("stroke", "#cbd5e1")
                    .attr("stroke-width", 2);

                // Line from spouse if exists
                if (spousePos) {
                    const p2x = spousePos.x;
                    const p2y = spousePos.y + spouseBubbleRadius + 5;
                    const mid2Y = p2y + (cy - p2y) * 0.5;
                    linksGroup.append("path")
                        .attr("d", `M ${p2x} ${p2y} C ${p2x} ${mid2Y}, ${cx} ${mid2Y}, ${cx} ${cy}`)
                        .attr("fill", "none")
                        .attr("stroke", "#cbd5e1")
                        .attr("stroke-width", 2);
                }
            });
        });

    }, [members, loading, navigate]);

    function handleZoomIn() {
        if (svgRef.current && zoomRef.current) {
            d3.select(svgRef.current).transition().call(zoomRef.current.scaleBy, 1.3);
        }
    }

    function handleZoomOut() {
        if (svgRef.current && zoomRef.current) {
            d3.select(svgRef.current).transition().call(zoomRef.current.scaleBy, 0.7);
        }
    }

    function handleResetZoom() {
        if (svgRef.current && zoomRef.current) {
            const width = wrapperRef.current.clientWidth;
            d3.select(svgRef.current).transition().call(
                zoomRef.current.transform,
                d3.zoomIdentity.translate(width / 2, 80).scale(0.75)
            );
        }
    }

    if (loading) {
        return (
            <div className="w-full h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
                <div className="w-full h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm flex items-center justify-center">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                        <p className="text-slate-500 dark:text-slate-400 text-sm">Loading family tree...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (members.length === 0) {
        return (
            <div className="w-full h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
                <div className="w-full h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm flex items-center justify-center">
                    <div className="text-center">
                        <Users size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
                        <h2 className="text-xl font-heading font-semibold text-navy-900 dark:text-slate-50 mb-2">No family members yet</h2>
                        <p className="text-slate-500 dark:text-slate-400 mb-6">Add members on the Dashboard to see your family tree.</p>
                        <button
                            onClick={() => navigate('/')}
                            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors"
                        >
                            Go to Dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
            <div ref={wrapperRef} className="w-full h-full overflow-hidden bg-white/85 dark:bg-slate-900/85 backdrop-blur-sm border-t border-slate-200 dark:border-slate-800 relative">

                {/* Header */}
                <div className="absolute top-6 left-6 z-10">
                    <h1 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-1">Family Tree</h1>
                    <p className="text-sm text-slate-500">{members.length} member{members.length !== 1 ? 's' : ''} · Click a node to view profile</p>
                </div>

                {/* Zoom Controls */}
                <div className="absolute right-6 bottom-6 flex flex-col gap-3 z-10">
                    <button onClick={handleZoomIn} className="w-10 h-10 bg-white dark:bg-slate-800 rounded-full shadow-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white transition-colors">
                        <ZoomIn size={18} />
                    </button>
                    <button onClick={handleZoomOut} className="w-10 h-10 bg-white dark:bg-slate-800 rounded-full shadow-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white transition-colors">
                        <ZoomOut size={18} />
                    </button>
                    <button onClick={handleResetZoom} className="w-10 h-10 bg-white dark:bg-slate-800 rounded-full shadow-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white transition-colors mt-2">
                        <Maximize size={18} />
                    </button>
                </div>

                <svg ref={svgRef} className="w-full h-full cursor-move"></svg>
            </div>
        </div>
    );
};

export default TreeView;
