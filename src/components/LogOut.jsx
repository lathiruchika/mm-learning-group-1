import { Link } from "react-router-dom";

const LogOut = () => {
    return (
        <div className="container text-center mt-auto py-3 bg-light">
            <h1>You are Logged Out</h1>
            <p className="mb-0">Choose a destination below.</p>
            <div className="mt-3">
                <Link className="btn btn-primary me-2" to="/">Login</Link>
                <Link className="btn btn-secondary" to="/">Home</Link>
            </div>
        </div>
    )
}

export default LogOut