import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router';
import AppShell from './components/Elements/Shell/AppShell';
import Home from './components/Pages/Home';
import Planner from './components/Pages/Planner';
import Lines from './components/Pages/Lines';
import Kreni from './components/Pages/Kreni';
import Saved from './components/Pages/Saved';
import Guide from './components/Pages/Guide';
import About from './components/Pages/About';
import Timetable from './components/Pages/Timetable';
import InterCityRoute from './components/Pages/InterCityRoute';
import Login from './components/Pages/Login';
import AdminRoute from './components/Elements/AdminRoute';
import './App.css';

const Admin = lazy(() => import('./components/Pages/Admin'));
const SurveyCapture = lazy(() => import('./components/Pages/SurveyCapture'));
const SurveyReview = lazy(() => import('./components/Pages/SurveyReview'));

const PublicShell = ({ children }) => (
    <div className="h-screen w-screen overflow-hidden">{children}</div>
);

const App = () => {
    return (
        <Routes>
            <Route element={<AppShell />}>
                <Route index element={<Home />} />
                <Route path="planer" element={<Planner />} />
                <Route path="linije" element={<Lines />} />
                <Route path="linije/:broj" element={<Lines />} />
                <Route path="sacuvano" element={<Saved />} />
                <Route path="vodic" element={<Guide />} />
                <Route path="kreni" element={<Kreni />} />
            </Route>
            <Route path="o-nama" element={<PublicShell><About /></PublicShell>} />
            <Route path="red-voznje/:lineId?" element={<PublicShell><Timetable /></PublicShell>} />
            <Route path="autobus/novi-sad-zrenjanin" element={<PublicShell><InterCityRoute corridor="novi-sad-zrenjanin" /></PublicShell>} />
            <Route path="autobus/zrenjanin-novi-sad" element={<PublicShell><InterCityRoute corridor="zrenjanin-novi-sad" /></PublicShell>} />
            <Route path="autobus/beograd-zrenjanin" element={<PublicShell><InterCityRoute corridor="beograd-zrenjanin" /></PublicShell>} />
            <Route path="autobus/kikinda-zrenjanin" element={<PublicShell><InterCityRoute corridor="kikinda-zrenjanin" /></PublicShell>} />
            <Route path="prijava" element={<Login />} />
            <Route
                path="admin"
                element={
                    <AdminRoute>
                        <Suspense fallback={null}><Admin /></Suspense>
                    </AdminRoute>
                }
            />
            <Route
                path="admin/survey"
                element={
                    <AdminRoute>
                        <Suspense fallback={null}><SurveyCapture /></Suspense>
                    </AdminRoute>
                }
            />
            <Route
                path="admin/survey/:id"
                element={
                    <AdminRoute>
                        <Suspense fallback={null}><SurveyReview /></Suspense>
                    </AdminRoute>
                }
            />
        </Routes>
    );
};

export default App;
