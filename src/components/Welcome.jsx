import { Link, useParams } from "react-router-dom";

const Welcome = () => {

  const { username } = useParams();


  return (
    <div className="container my-4 py-4">
      <div className="row justify-content-center">
        <div className="col-sm-10 col-md-8 col-lg-6">
          <div className="text-center">
            <h1 className="mb-3">Welcome</h1>
            <h2 className="mb-3">Hi, {username}</h2>
            <p className="mb-3">Ready to manage your todos?</p>
            <Link className="btn btn-primary" to="/list-todos">View Todos</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Welcome;
