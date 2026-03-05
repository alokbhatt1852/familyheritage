import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { AuthProvider } from './context/AuthContext.jsx'
import { GroupProvider } from './context/GroupContext'

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <AuthProvider>
            <GroupProvider>
                <App />
            </GroupProvider>
        </AuthProvider>
    </React.StrictMode>,
)
