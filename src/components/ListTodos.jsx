
import { useCallback, useEffect, useState } from "react";
import { retrieveTodosForAllUsers, deleteTodoApi } from "./api/TodoApi";
import { useAuth } from "./security/AuthContext";
import { useNavigate } from "react-router-dom";


const ListTodos = () => {

    // //your todos list objects
    // const todos = [{ id: 1, description: "Learn AWS" },
    // { id: 2, description: "Learn AWS" }
    // ]

    const [todos, setTodos] = useState([]);
    const [message, setMessage] = useState(null);
    const [loadState, setLoadState] = useState("loading");
    const authContext = useAuth();
    const username = authContext.username;
    const navigate = useNavigate();


    const refreshTodos = useCallback(() => {
        setLoadState("loading");
        retrieveTodosForAllUsers(username)
            .then((response) => {
                console.log(response)
                if (Array.isArray(response?.data)) {
                    setTodos(response.data)
                    setLoadState("success")
                } else {
                    setLoadState("error")
                }
            })
            .catch(() => setLoadState("error"))
    }, [username])


    useEffect(() => {
        refreshTodos()
    }, [refreshTodos])

    const deleteTodo = (id) => {
        console.log("clicked" + id);
        deleteTodoApi(username, id)
            .then(
                () => {
                    setMessage(`Todo with id: ${id} is deleted.`)
                    refreshTodos()
                }
            )
    }

    const updateTodo = (id) => {
        console.log("clicked" + id);
        navigate(`/list-todos/${id}`)
        
    }

    const addTodo = () => {
        navigate('/list-todos/-1')
    }

    return (
        <div className="container my-4 py-4">
            <div className="row justify-content-center">
                <div className="col-12 col-lg-10">
                    <h1 className="text-center mb-4">List of Todos</h1>
                    {
                        message && <div role="status" className="alert alert-warning">{message}</div>
                    }
                    {loadState === "loading" && (
                        <div role="status" className="text-center py-4">Loading todos...</div>
                    )}
                    {loadState === "error" && (
                        <div className="text-center">
                            <div role="alert" className="alert alert-danger">
                                Unable to retrieve todos. Please try again.
                            </div>
                            <button type="button" className="btn btn-secondary" onClick={refreshTodos}>
                                Retry
                            </button>
                        </div>
                    )}
                    {loadState === "success" && todos.length === 0 && (
                        <div className="alert alert-info text-center" role="status">
                            No todos found.
                        </div>
                    )}
                    {loadState === "success" && todos.length > 0 && (
                        <div className="table-responsive">
                            <table className="table align-middle">
                                <thead>
                                    <tr>
                                        <th scope="col">Description</th>
                                        <th scope="col">Is Done?</th>
                                        <th scope="col">Target Date</th>
                                        <th scope="col">Delete</th>
                                        <th scope="col">Update</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {todos.map(todo => (
                                        <tr key={todo.id}>
                                            <td>{todo.description}</td>
                                            <td>{todo.done.toString()}</td>
                                            {/* <td>{todo.targetDate.toDateString()}</td> */}
                                            <td>{todo.targetDate.toString()}</td>
                                            <td><button type="button" className="btn btn-warning" onClick={() => deleteTodo(todo.id)}>Delete</button></td>
                                            <td><button type="button" className="btn btn-success" onClick={() => updateTodo(todo.id)}>Update</button></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
            <div className="d-flex justify-content-center mt-3">
                <button type="button" className="btn btn-success" onClick={addTodo}>Add New Todo</button>
            </div>
        </div>
    );
};

export default ListTodos;
