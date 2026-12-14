
import {React} from "react";
import "../App.css";
import { Link } from "react-router-dom";

export default function LandingPage() {
    return (
        <div className="landingPageContainer">
            <nav>
                <div className="navHeader">
                    <h2>RushZoom</h2>
                    <i class="fa-solid fa-bus"></i>
                </div>
                <div className="navList">
                    <p>Join as Guest</p>
                    <p>Register</p>
                    <div role="button">Login</div>

                </div>
            </nav>
            <div className="landingMainContainer">
                <div>
                    <h1><span style={{color:"#F08000"}}>Connect</span> with your Loved Ones</h1>
                    <p>Cover a distance By RushZoom</p>
                    <br></br>
                    <div role="button" className="getStartedBtn">
                        <Link to="/auth">Get Started</Link>
                    </div>
                </div>
                <div className="img">
                    <img src="/mobile.png" alt="RushZoom Mobile UI" />
                </div>
        
            </div>
        </div>

    )
}