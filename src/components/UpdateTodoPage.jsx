import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "./security/AuthContext";
import { createTodoApi, retrieveOneTodoApi, updateTodoApi } from "./api/TodoApi";
import { useCallback, useEffect, useState } from "react";
import { ErrorMessage, Field, Form, Formik } from "formik";
import moment from "moment";

const UpdateTodoPage = () => {

  const authContext = useAuth();
  const username = authContext.username;
  const { id } = useParams();
  const isCreate = id == -1;
  const [initialValues, setInitialValues] = useState({ description: "", targetDate: "" });
  const [editLoadState, setEditLoadState] = useState(isCreate ? "ready" : "loading");
  const [saveError, setSaveError] = useState("");
  const navigate = useNavigate();

  const retrieveOneTodoForUpdate = useCallback(() => {
    if (!isCreate) {
      setEditLoadState("loading");
      retrieveOneTodoApi(username, id)
        .then(response => {
          const todo = response && response.data;
          const hasValidTodo = todo
            && typeof todo === "object"
            && !Array.isArray(todo)
            && typeof todo.description === "string"
            && todo.description.length >= 8
            && typeof todo.targetDate === "string"
            && todo.targetDate !== ""
            && moment(todo.targetDate).isValid();

          if (!hasValidTodo) {
            setEditLoadState("error");
            return;
          }

          setInitialValues({
            description: todo.description,
            targetDate: todo.targetDate
          });
          setEditLoadState("ready");
        })
        .catch(() => setEditLoadState("error"));
    }
  }, [id, isCreate, username])

  useEffect(() => {
    retrieveOneTodoForUpdate()
  }, [retrieveOneTodoForUpdate])

  async function onSubmit(value) {
    const todo = {
      id: id,
      username: username,
      description: value.description,
      targetDate: value.targetDate,
      done: false
    }

    setSaveError("");
    try {
      if (isCreate) {
        await createTodoApi(username, todo);
      } else {
        await updateTodoApi(username, id, todo);
      }
      navigate('/list-todos');
    } catch {
      setSaveError(isCreate
        ? "Unable to create todo. Please try again."
        : "Unable to update todo. Please try again.");
    }
  }

  function validate(value) {
    let erros = {}
    if (value.description.length < 8) {
      erros.description = "Enter atlease 8 characters for description"
    }
    if (value.targetDate == "" || !moment(value.targetDate).isValid()) {
      erros.targetDate = "Please enter a date"
    }
    return erros;
  }



  return (
    <div className="container my-4 py-4">
      <div className="row justify-content-center">
        <div className="col-sm-10 col-md-8 col-lg-6">
      <h1 className="text-center mb-4">
        Enter your Todo Details
      </h1>
      <div className="d-flex justify-content-center">
        {!isCreate && editLoadState === "loading" && (
          <div role="status">Loading todo...</div>
        )}
        {!isCreate && editLoadState === "error" && (
          <div>
            <div role="alert" className="alert alert-danger">Unable to load todo. Please try again.</div>
            <button type="button" className="btn btn-secondary" onClick={retrieveOneTodoForUpdate}>
              Retry
            </button>
          </div>
        )}
        {(isCreate || editLoadState === "ready") && (
        <Formik
          initialValues={initialValues}
          enableReinitialize={true}
          onSubmit={onSubmit}
          validate={validate}
          validateOnChange={false}
          validateOnBlur={false}
        >
          {
            (formik) => (

              <Form className="w-100">
                {saveError && <div role="alert" className="alert alert-danger">{saveError}</div>}
                <fieldset className="form-group mb-3">
                  <label className="mb-1" htmlFor="description">Description</label>
                  <Field
                    type="text"
                    id="description"
                    className={`form-control${formik.errors.description ? " is-invalid" : ""}`}
                    name="description"
                    aria-invalid={Boolean(formik.errors.description)}
                    aria-describedby={formik.errors.description ? "description-error" : undefined}
                    onChange={event => formik.setFieldValue("description", event.target.value, formik.submitCount > 0)}
                  />
                  <ErrorMessage
                    name="description"
                    component="div"
                    id="description-error"
                    className="invalid-feedback d-block"
                  />
                </fieldset>
                <fieldset className="form-group mb-3">
                  <label className="mb-1" htmlFor="targetDate">TargetDate</label>
                  <Field
                    type="date"
                    id="targetDate"
                    className={`form-control${formik.errors.targetDate ? " is-invalid" : ""}`}
                    name="targetDate"
                    aria-invalid={Boolean(formik.errors.targetDate)}
                    aria-describedby={formik.errors.targetDate ? "targetDate-error" : undefined}
                    onChange={event => formik.setFieldValue("targetDate", event.target.value, formik.submitCount > 0)}
                  />
                  <ErrorMessage
                    name="targetDate"
                    component="div"
                    id="targetDate-error"
                    className="invalid-feedback d-block"
                  />
                </fieldset>
                <button className="btn btn-success mt-2 px-4" type="submit">Save</button>
              </Form>
            )
          }
        </Formik>
        )}
      </div>
        </div>
      </div>
    </div>
  )
}

export default UpdateTodoPage;