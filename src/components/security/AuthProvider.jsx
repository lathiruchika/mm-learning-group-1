import { useState } from "react";
import { AuthContext } from "./AuthContext";

//share the created context with other components
// eslint-disable-next-line react/prop-types
function AuthProvider({ children }) {

    //put some state in the context
    const [isAuthenticated, setAuthenticated] = useState(false);
    const [username, setUsername] = useState(null)

    function login(username, password) {
        if (username === "darshan" && password === "dummy") {
            setAuthenticated(true)
            setUsername(username)
            return true
        } else {
            setAuthenticated(false)
            setUsername(null)
            return false
        }
    }

    function logout(){
        setAuthenticated(false)
    }

    return (
        <AuthContext.Provider value={{ isAuthenticated, login, logout, username }} >
            {children}
        </AuthContext.Provider>
    )
}

export default AuthProvider;