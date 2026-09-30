import React from 'react';
import ReactDOM from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import App from './App';
import {ManetProvider} from './context/ManetContext';
import './styles.jsx';
ReactDOM.createRoot(document.getElementById('root'))
.render(<React.StrictMode><BrowserRouter><ManetProvider>
    <App/></ManetProvider>
    </BrowserRouter></React.StrictMode>);