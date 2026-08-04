import { StrictMode } from 'react';
import Home from './pages/Home';

function App() {

    return (
        // <BrowserRouter>
        //     {/* CssBaseline kicks out default browser margins for a clean MUI look */}
        //     <CssBaseline />
        //     <AppNavRouter />
        // </BrowserRouter>
        <StrictMode>
            <Home />
        </StrictMode>
    )    
}

export default App;
