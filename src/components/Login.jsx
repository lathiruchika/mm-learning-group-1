import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./security/AuthContext";


const Login = () => {

    const authContext = useAuth();


    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showErrorMessage, setShowErrorMessage] = useState(false);
    const navigate = useNavigate();

    const onChangeUserHandler = (e) => {
        setUsername(e.target.value);
    }
    const onChangePasswordHandler = (e) => {
        setPassword(e.target.value);
    }

    const handleSubmit = () => {
        if (authContext.login(username, password)) {
            navigate(`/welcome/${username}`);
        } else {
            authContext.setAuthenticated(false)
            setShowErrorMessage(true);
        }
    }

    return (
        <div className="container my-4 py-4">
            <div className="row justify-content-center">
                <div className="col-sm-10 col-md-8 col-lg-6">
                    <div className="Login">
                        <h1 className="mb-4">Login</h1>
                        {showErrorMessage && <div role="alert" className="alert alert-danger">Authentication Failed</div>}
                        <div className="form-group mb-3">
                            <label className="mb-1" htmlFor="login-username">User Name:</label>
                            <input type="text" id="login-username" className="form-control" name="username" value={username} onChange={onChangeUserHandler} />
                        </div>
                        <div className="form-group mb-3">
                            <label className="mb-1" htmlFor="login-password">Password:</label>
                            <input type="password" id="login-password" className="form-control" name="password" value={password} onChange={onChangePasswordHandler} />
                        </div>
                        <div className="form-group mt-3">
                            <button type="button" className="btn btn-primary" onClick={handleSubmit}>Login</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Login;
