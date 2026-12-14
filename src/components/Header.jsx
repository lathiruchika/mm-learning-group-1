import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./security/AuthContext";

const Header = () => {

  const authContext = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isNavOpen, setIsNavOpen] = useState(false);
  const isAuthenticated = authContext.isAuthenticated;
  const isWelcomeActive = location.pathname.startsWith("/welcome/");
  const isTodosActive = location.pathname.startsWith("/list-todos");
  const isLogoutActive = location.pathname === "/logout";
  const isLoginActive = location.pathname === "/" || location.pathname === "/login";

  function loggedOut(event) {
    event.preventDefault();
    authContext.logout();
    setIsNavOpen(false);
    navigate("/logout");
  }

  function closeNavigation() {
    setIsNavOpen(false);
  }

  return (

    <nav className="navbar navbar-expand-lg navbar-light bg-light">
      <div className="container">
        <Link
          className="navbar-brand fw-bold text-primary"
          to={isAuthenticated ? "/welcome/darshan" : "/"}
          onClick={closeNavigation}
        >
          Todo App
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          aria-controls="main-navigation"
          aria-expanded={isNavOpen}
          aria-label="Toggle navigation"
          onClick={() => setIsNavOpen((isOpen) => !isOpen)}
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div
          id="main-navigation"
          className={`collapse navbar-collapse${isNavOpen ? " show" : ""}`}
        >
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            {isAuthenticated &&
              <li className="nav-item">
                <Link
                  className={`nav-link${isWelcomeActive ? " active" : ""}`}
                  to="/welcome/darshan"
                  aria-current={isWelcomeActive ? "page" : undefined}
                  onClick={closeNavigation}
                >
                  Home
                </Link>
              </li>
            }
            {isAuthenticated &&
              <li className="nav-item">
                <Link
                  className={`nav-link${isTodosActive ? " active" : ""}`}
                  to="/list-todos"
                  aria-current={isTodosActive ? "page" : undefined}
                  onClick={closeNavigation}
                >
                  Yours Todo Lists
                </Link>
              </li>
            }
          </ul>
          <ul className="navbar-nav ms-lg-auto mb-2 mb-lg-0">
            {isAuthenticated &&
              <li className="nav-item">
                <Link
                  className={`nav-link${isLogoutActive ? " active" : ""}`}
                  to="/logout"
                  aria-current={isLogoutActive ? "page" : undefined}
                  onClick={loggedOut}
                >
                  LogOut
                </Link>
              </li>
            }
            {!isAuthenticated &&
            <li className="nav-item">
              <Link
                className={`nav-link${isLoginActive ? " active" : ""}`}
                to="/"
                aria-current={isLoginActive ? "page" : undefined}
                onClick={closeNavigation}
              >
                LogIn
              </Link>
            </li>
            }
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default Header;
