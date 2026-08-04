import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Box from "@mui/material/Box";
import NavBar from "../components/NavBar";
import PhotoGallery from "../components/PhotoGallery";
import AlbumGallery from "../components/AlbumGallery";
import AppFooter from "../components/AppFooter";
import Contact from "../pages/Contact";
import UserPage from "../pages/UserPage";
import UserEdit from "../pages/UserEdit";
import AlbumPage from './AlbumPage';
import AlbumEdit from './AlbumEdit';
import PhotoPage from './PhotoPage';
import PhotoEdit from './PhotoEdit';
import AlbumPhotosPage from './AlbumPhotosPage';

function Home() {
    return (
        <Router>
            <Box 
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: '100vh', // force the container to fill the screen
                    width: '100%'
                }}
            >
                <NavBar />
                {/* This box grows to push the footer to the bottom */}
                <Box 
                    component="main" 
                    sx={{ 
                        flexGrow: 1,
                        display: 'flex',
                        alignItems: 'center', // Center gallery vertically in the middle
                        justifyContent: 'center',
                        width: '100%',
                        py: 4 // Optional: adds some space 
                    }}
                >   
                    <Routes>
                        <Route path='/' element={<PhotoGallery />} />
                        <Route path='/users' element={<UserPage />} />
                        <Route path='/users/edit/:id' element={<UserEdit />} />
                        <Route path='/albums' element={<AlbumPage />} />
                        <Route path='/albums/edit/:id' element={<AlbumEdit />} />
                        <Route path='/contact' element={<Contact />} />
                        <Route path='/photos' element={<PhotoPage />} />
                        <Route path='/photos/edit/:id' element={<PhotoEdit />} />
                        <Route path='/portfolio/:event' element={<AlbumGallery />} />
                        <Route path='/albums/:album_id' element={<AlbumPhotosPage />} />
                    </Routes>
                </Box>
                <AppFooter name="React Python App" />
            </Box>
        </Router>
    )
}
export default Home;