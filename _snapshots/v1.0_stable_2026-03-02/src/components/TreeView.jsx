import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useNavigate } from 'react-router-dom';
import { ZoomIn, ZoomOut, Maximize, Users } from 'lucide-react';
import { getAllMembers } from '../firestoreService';

const TreeView = () => {
    const svgRef = useRef(null);
    const wrapperRef = useRef(null);
    const zoomRef = useRef(null);
    const navigate = useNavigate();
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getAllMembers()
            .then(data => {
                setMembers(data);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to load members:', err);
                setLoading(false);
            });
    }, []);

    useEffect(() => {
        if (loading || !svgRef.current || !wrapperRef.current || members.length === 0) return;

        // Build hierarchy from flat member list
        const memberMap = {};
        members.forEach(m => { memberMap[m.id] = { ...m, children: [] }; });

        // For spouse pairs, decide who is the "primary" tree node and who is
        // the "bubble". With bidirectional links (A→B and B→A), we must only
        // exclude ONE of them — otherwise both get excluded, roots becomes
        // empty, and the fallback adds everyone back as duplicates.
        const spouseExcluded = new Set();
        members.forEach(m => {
            if (m.spouseId && memberMap[m.spouseId]) {
                // Only exclude the spouse if this member is NOT already excluded
                // This guarantees exactly one member per pair stays in the tree
                if (!spouseExcluded.has(m.id)) {
                    spouseExcluded.add(m.spouseId);
                }
            }
        });

        const roots = [];
        members.forEach(m => {
            const node = memberMap[m.id];
            const parentId = m.fatherId || m.motherId;
            if (parentId && memberMap[parentId]) {
                // Avoid duplicate children
                if (!memberMap[parentId].children.find(c => c.id === m.id)) {
                    memberMap[parentId].children.push(node);
                }
            } else if (!spouseExcluded.has(m.id)) {
                roots.push(node);
            }
        });

        // If no roots found (circular references?), just use all members as roots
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

        d3.select(svgRef.current).selectAll("*").remove();

        const svg = d3.select(svgRef.current)
            .attr("width", "100%")
            .attr("height", height)
            .style("background-color", "transparent");

        const g = svg.append("g");

        const zoom = d3.zoom()
            .scaleExtent([0.1, 3])
            .on('zoom', (e) => g.attr('transform', e.transform));
        svg.call(zoom);
        zoomRef.current = zoom;

        const root = d3.hierarchy(rootData);

        const treeLayout = d3.tree()
            .nodeSize([160, 180])
            .separation((a, b) => (a.parent === b.parent ? 1.2 : 1.6));

        treeLayout(root);

        // Center the tree
        svg.call(zoom.transform, d3.zoomIdentity.translate(width / 2, 80).scale(0.75));

        // Draw links
        g.selectAll(".link")
            .data(root.links().filter(d => !d.source.data.isVirtualRoot))
            .enter()
            .append("path")
            .attr("class", "link")
            .attr("d", d => {
                const sx = d.source.x;
                const sy = d.source.y + nodeRadius + 30;
                const tx = d.target.x;
                const ty = d.target.y - nodeRadius - 5;
                const midY = sy + (ty - sy) / 2;
                return `M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty}`;
            })
            .attr("fill", "none")
            .attr("stroke", "#cbd5e1")
            .attr("stroke-width", 2);

        // Draw nodes
        const node = g.selectAll(".node")
            .data(root.descendants().filter(d => !d.data.isVirtualRoot))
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
            .attr("stroke", d => {
                if (d.data.gender === 'Male') return '#0f172a';
                if (d.data.gender === 'Female') return '#14b8a6';
                return '#94a3b8';
            })
            .attr("stroke-width", 3);

        // Inner circle
        node.append("circle")
            .attr("r", nodeRadius)
            .attr("fill", "#f1f5f9")
            .style("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))");

        // Initials text inside circle
        node.append("text")
            .attr("text-anchor", "middle")
            .attr("dy", "0.35em")
            .attr("font-family", "Inter")
            .attr("font-size", "16px")
            .attr("font-weight", "700")
            .attr("fill", "#475569")
            .text(d => `${(d.data.firstName || '?')[0]}${(d.data.lastName || '?')[0]}`);

        // Name below
        node.append("text")
            .attr("y", nodeRadius + 20)
            .attr("text-anchor", "middle")
            .attr("font-family", "Inter")
            .attr("font-size", "13px")
            .attr("font-weight", "600")
            .attr("fill", "#0f172a")
            .text(d => `${d.data.firstName || ''} ${d.data.lastName || ''}`);

        // Dates below name
        node.append("text")
            .attr("y", nodeRadius + 35)
            .attr("text-anchor", "middle")
            .attr("font-family", "Inter")
            .attr("font-size", "10px")
            .attr("font-weight", "400")
            .attr("fill", "#94a3b8")
            .text(d => d.data.dateOfBirth || '');

        // Draw spouse connections
        root.descendants().filter(d => !d.data.isVirtualRoot).forEach(d => {
            if (d.data.spouseId) {
                const spouseName = members.find(m => m.id === d.data.spouseId);
                if (spouseName) {
                    // Draw spouse marker to the right
                    const spouseG = g.append("g")
                        .attr("transform", `translate(${d.x + nodeRadius + 60},${d.y})`)
                        .style("cursor", "pointer")
                        .on("click", (event) => {
                            event.stopPropagation();
                            navigate(`/profile/${spouseName.id}`);
                        });

                    // Connecting line
                    g.append("line")
                        .attr("x1", d.x + nodeRadius + 3)
                        .attr("y1", d.y)
                        .attr("x2", d.x + nodeRadius + 35)
                        .attr("y2", d.y)
                        .attr("stroke", "#cbd5e1")
                        .attr("stroke-width", 2);

                    // Small circle for spouse
                    spouseG.append("circle")
                        .attr("r", 22)
                        .attr("fill", "#f1f5f9")
                        .attr("stroke", spouseName.gender === 'Male' ? '#0f172a' : spouseName.gender === 'Female' ? '#14b8a6' : '#94a3b8')
                        .attr("stroke-width", 2);

                    spouseG.append("text")
                        .attr("text-anchor", "middle")
                        .attr("dy", "0.35em")
                        .attr("font-family", "Inter")
                        .attr("font-size", "11px")
                        .attr("font-weight", "700")
                        .attr("fill", "#475569")
                        .text(`${(spouseName.firstName || '?')[0]}${(spouseName.lastName || '?')[0]}`);

                    spouseG.append("text")
                        .attr("y", 32)
                        .attr("text-anchor", "middle")
                        .attr("font-family", "Inter")
                        .attr("font-size", "10px")
                        .attr("font-weight", "500")
                        .attr("fill", "#64748b")
                        .text(`${spouseName.firstName}`);
                }
            }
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
            <div className="w-full h-[calc(100vh-64px)] flex items-center justify-center bg-slate-50 dark:bg-slate-900">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Loading family tree...</p>
                </div>
            </div>
        );
    }

    if (members.length === 0) {
        return (
            <div className="w-full h-[calc(100vh-64px)] flex items-center justify-center bg-slate-50 dark:bg-slate-900">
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
        );
    }

    return (
        <div ref={wrapperRef} className="w-full h-[calc(100vh-64px)] overflow-hidden bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 relative">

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
    );
};

export default TreeView;
