
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [students, setStudents] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [activityEmail, setActivityEmail] = useState("");
  const [activities, setActivities] = useState([]);
  const [file, setFile] = useState(null);

  const [apiStatus, setApiStatus] = useState("Checking...");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Check backend and load students when page opens
  useEffect(() => {
    checkApi();
    loadStudents();
  }, []);

  // Check backend health
  async function checkApi() {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      const result = await response.text();

      setApiStatus(
        response.ok && result.trim() === "ok"
          ? "Connected"
          : "Unavailable"
      );
    } catch {
      setApiStatus("Unavailable");
    }
  }

  // Load students from Azure SQL
  async function loadStudents() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/students`);

      if (!response.ok) {
        throw new Error("Could not load students");
      }

      const data = await response.json();
      setStudents(data);
    } catch (err) {
      setError(err.message);
    }
  }

  // Register student
  async function registerStudent(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/students`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Student registration failed");
      }

      setMessage(
        `Student ${data.student.Name} registered successfully!`
      );

      setName("");
      setEmail("");

      await loadStudents();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Load student activity from Cosmos DB
  async function loadActivity(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    setActivities([]);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/activity/${encodeURIComponent(
          activityEmail.trim()
        )}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load activity");
      }

      setActivities(data);
      setMessage(`Activity loaded for ${activityEmail}`);
    } catch (err) {
      setError(err.message);
    }
  }

  // Upload assignment to Azure Blob Storage
  async function uploadFile(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!file) {
      setError("Please select a file first.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      setLoading(true);

      const response = await fetch(`${API_BASE_URL}/api/upload`, {
        method: "POST",
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "File upload failed");
      }

      setMessage(`File uploaded successfully: ${data.fileName}`);
      setFile(null);
      e.target.reset();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">C</div>
          <div>
            <h2>CampusConnect</h2>
            <p>Student Portal</p>
          </div>
        </div>

        <nav>
          <a href="#dashboard" className="active">Dashboard</a>
          <a href="#register">Add Student</a>
          <a href="#students">Students</a>
          <a href="#activity">Activity</a>
          <a href="#upload">File Upload</a>
        </nav>

        <div className="sidebar-footer">
          <span
            className={`status-dot ${
              apiStatus === "Connected" ? "online" : ""
            }`}
          ></span>
          API: {apiStatus}
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">CAMPUS MANAGEMENT SYSTEM</p>
            <h1>Student Dashboard</h1>
          </div>

          <div className="top-status">
            <span
              className={`status-dot ${
                apiStatus === "Connected" ? "online" : ""
              }`}
            ></span>
            {apiStatus}
          </div>
        </header>

        {message && <div className="alert success">{message}</div>}
        {error && <div className="alert danger">{error}</div>}

        <section id="dashboard" className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">Total Students</span>
            <strong>{students.length}</strong>
            <span className="stat-note">Records from Azure SQL</span>
          </div>

          <div className="stat-card">
            <span className="stat-label">Backend Status</span>
            <strong className="status-value">{apiStatus}</strong>
            <span className="stat-note">API health check</span>
          </div>

          <div className="stat-card">
            <span className="stat-label">Cloud Database</span>
            <strong>Azure</strong>
            <span className="stat-note">SQL + Cosmos DB</span>
          </div>
        </section>

        <section id="register" className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">STUDENT MANAGEMENT</p>
              <h2>Register a Student</h2>
              <p>Add a student through the frontend form.</p>
            </div>
          </div>

          <form onSubmit={registerStudent} className="form-grid">
            <div className="field">
              <label htmlFor="studentName">Student Name</label>
              <input
                id="studentName"
                type="text"
                placeholder="Enter full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength="100"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="studentEmail">Email Address</label>
              <input
                id="studentEmail"
                type="email"
                placeholder="student@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength="255"
                required
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? "Registering..." : "Register Student"}
            </button>
          </form>
        </section>

        <section id="students" className="panel">
          <div className="section-heading row-heading">
            <div>
              <p className="eyebrow">DATABASE RECORDS</p>
              <h2>Registered Students</h2>
              <p>Student information fetched from Azure SQL.</p>
            </div>

            <button
              className="secondary-button"
              onClick={loadStudents}
              type="button"
            >
              Refresh List
            </button>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Student Name</th>
                  <th>Email</th>
                  <th>Created At</th>
                </tr>
              </thead>

              <tbody>
                {students.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="empty">
                      No student records found.
                    </td>
                  </tr>
                ) : (
                  students.map((student) => (
                    <tr key={student.Id}>
                      <td>#{student.Id}</td>
                      <td>{student.Name}</td>
                      <td>{student.Email}</td>
                      <td>
                        {student.CreatedAt
                          ? new Date(student.CreatedAt).toLocaleString()
                          : "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section id="activity" className="panel">
          <div className="section-heading">
            <p className="eyebrow">COSMOS DB</p>
            <h2>Student Activity</h2>
            <p>Search a student's activity history by email.</p>
          </div>

          <form onSubmit={loadActivity} className="inline-form">
            <input
              type="email"
              placeholder="Enter student email"
              value={activityEmail}
              onChange={(e) => setActivityEmail(e.target.value)}
              required
            />

            <button type="submit">Load Activity</button>
          </form>

          <div className="activity-list">
            {activities.map((item) => (
              <div className="activity-item" key={item.id}>
                <div className="activity-icon">✓</div>
                <div>
                  <strong>{item.type}</strong>
                  <p>{item.studentId}</p>
                  <small>
                    {new Date(item.at).toLocaleString()}
                  </small>
                </div>
              </div>
            ))} 

            {activities.length === 0 && (
              <p className="empty-text">No activity loaded yet.</p>
            )}
          </div>
        </section>

        <section id="upload" className="panel">
          <div className="section-heading">
            <p className="eyebrow">AZURE BLOB STORAGE</p>
            <h2>Upload Assignment</h2>
            <p>Upload a file to the private uploads container.</p>
          </div>

          <form onSubmit={uploadFile} className="upload-form">
            <input
              type="file"
              onChange={(e) => setFile(e.target.files[0] || null)}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Uploading..." : "Upload File"}
            </button>
          </form>

          <p className="helper-text">Maximum file size: 10 MB.</p>
        </section>

        <footer>
          CampusConnect · Azure Secure 3-Tier Web App
        </footer>
      </main>
    </div>
  );
}

export default App;
