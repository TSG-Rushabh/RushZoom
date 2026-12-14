// import logo from './logo.svg';
import './App.css';
import LandingPage from './pages/landing';
import Authentication from  './pages/authentication';
import VideoMeet from './pages/videoMeet';
import Homecomponent from './pages/HomeComponent';
import {Route ,BrowserRouter as Router,Routes} from 'react-router-dom';
import { AuthContext } from "./contexts/AuthContext";
import { AuthProvider } from './contexts/AuthContext';

function App() {
  return (
    <Router>
      <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage/>}/>
        <Route path="/auth" element={<Authentication/>}/>
        <Route path="/:url" element={<VideoMeet/>}/>
        <Route path="/home" element={<Homecomponent/>}/>  
      </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
