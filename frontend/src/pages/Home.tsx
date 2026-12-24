import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import AnnouncementBar from "../components/AnnouncementBar";
import NavBar from "../components/NavBar";
import PhotoGallery from "../components/PhotoGallery";
import AlbumGallery from "../components/AlbumGallery";
import AppFooter from "../components/AppFooter";
import ChatBot from "../components/ChatBot";
import Contact from "../pages/Contact";
import AlbumPhotosPage from './AlbumPhotosPage';
import AdminUsers from './AdminUsers';
import AdminAlbums from './AdminAlbums';
import AdminPhotos from './AdminPhotos';
import AdminFeatured from './AdminFeatured';
import AdminOrders from './AdminOrders';
import AdminSettings from './AdminSettings';
import AdminDiscounts from './AdminDiscounts';
import AdminAnnouncements from './AdminAnnouncements';
import AdminStatistics from './AdminStatistics';
import AboutMe from './AboutMe';
import AlbumCreate from './AlbumCreate';
import PhotoCreate from './PhotoCreate';
import Checkout from './Checkout';
import Experiences from './Experiences';
import FavoritesPage from './FavoritesPage';
import UserOrders from './UserOrders';
import Testimonials from './Testimonials';
import Login from './Login';
import Register from './Register';
import ResetConfirmPassword from './ResetConfirmPassword';
import ResetPassword from './ResetPassword';
import AuthProvider from '../auth/AuthProvider';
import CartProvider from '../cart/CartProvider';
import RequireAdmin from '../auth/RequireAdmin';
import RequireLogin from '../auth/RequireLogin';
import SettingsLoader from '../settings/SettingsLoader';

function Home() {
    return (
        <SettingsLoader>
            <Router>
                <AuthProvider>
                    <CartProvider>
                        <div className="flex min-h-screen flex-col">
                            <AnnouncementBar />
                            <NavBar />
                            {/* Grows to push the footer to the bottom */}
                            <main className="mx-auto flex w-full max-w-384 grow flex-col items-center px-3 py-6 sm:px-6">
                                <div className="mx-auto flex items-center w-full max-w-7xl grow flex-col px-0 py-6 sm:px-6 border rounded-lg bg-gradient-to-b from-white/90 via-neutral-100 to-gray-200/80 border-neutral-300/70 shadow-sm">
                                    <Routes>
                                        <Route path='/' element={<PhotoGallery />} />
                                        <Route path='/login' element={<Login />} />
                                        <Route path='/register' element={<Register />} />
                                        <Route path='/reset-password' element={<ResetPassword />} />
                                        <Route path='/reset-password/confirm' element={<ResetConfirmPassword />} />
                                        <Route element={<RequireAdmin />}>
                                            <Route path='/admin/users' element={<AdminUsers />} />
                                            <Route path='/admin/albums' element={<AdminAlbums />} />
                                            <Route path='/admin/photos' element={<AdminPhotos />} />
                                            <Route path='/admin/featured' element={<AdminFeatured />} />
                                            <Route path='/admin/orders' element={<AdminOrders />} />
                                            <Route path='/admin/discounts' element={<AdminDiscounts />} />
                                            <Route path='/admin/announcements' element={<AdminAnnouncements />} />
                                            <Route path='/admin/statistics' element={<AdminStatistics />} />
                                            <Route path='/admin/settings' element={<AdminSettings />} />
                                            <Route path='/albums/new' element={<AlbumCreate />} />
                                            <Route path='/albums/:album_id/photos/new' element={<PhotoCreate />} />
                                        </Route>
                                        <Route element={<RequireLogin />}>
                                            <Route path='/favorites' element={<FavoritesPage />} />
                                            <Route path='/orders' element={<UserOrders />} />
                                        </Route>
                                        <Route path='/checkout' element={<Checkout />} />
                                        <Route path='/contact' element={<Contact />} />
                                        <Route path='/about-me' element={<AboutMe />} />
                                        <Route path='/info/experiences' element={<Experiences />} />
                                        <Route path='/info/testimonials' element={<Testimonials />} />
                                        <Route path='/portfolio/:event' element={<AlbumGallery />} />
                                        <Route path='/albums' element={<AlbumGallery />} />
                                        <Route path='/albums/:album_id' element={<AlbumPhotosPage />} />
                                    </Routes>
                                </div>
                            </main>
                            <AppFooter name="React Python App" />
                            <ChatBot />
                        </div>
                    </CartProvider>
                </AuthProvider>
            </Router>
        </SettingsLoader>
    )
}
export default Home;