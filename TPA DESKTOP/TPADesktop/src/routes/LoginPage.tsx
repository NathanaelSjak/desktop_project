import { invoke } from "@tauri-apps/api";
import { NavBarComponent } from "../components/NavBarComponent";
import { useNavigate } from "react-router-dom";
import { LoginCard } from "../components/LoginCard";

export default function LoginPage(){
    return (
        <div className="bg-purple-950 w-screen h-screen">
            <NavBarComponent/>
            <LoginCard/>
        </div>
    )
}
