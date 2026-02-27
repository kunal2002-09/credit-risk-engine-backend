import { useEffect, useMemo, useState } from 'react';
import { createApplication, deleteApplication, getApplications, type ApplicationSummary } from '../api';
import { useNavigate } from 'react-router-dom';

const HomePage = () => {
  const [createLoading, setCreateLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchApplications = async () => {
    setListLoading(true);
    setError(null);
    try {
      const res = await getApplications();
      setApplications(res.items);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    void fetchApplications();
  }, []);

  const handleCreate = async () => {
    setCreateLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await createApplication();
      setApplicationId(res.applicationId);
      setNotice('Application created');
      await fetchApplications();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreateLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm('Delete this application? This cannot be undone.');
    if (!confirmed) return;
    setDeletingId(id);
    setError(null);
    setNotice(null);
    try {
      await deleteApplication(id);
      setNotice('Application deleted');
      await fetchApplications();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  const emptyState = useMemo(() => !listLoading && applications.length === 0, [applications, listLoading]);

  const handleView = async (id: string) => {
    // Refresh list so the detail view lands on fresh data
    await fetchApplications();
    navigate(`/application/${id}`);
  };

  return (
    <div className="container">
      <div className="card">
        <div className="header">
          <div>
            <h1 className="title">Credit Risk Engine</h1>
            <p className="subtitle">Create an application and stream risk scores in seconds.</p>
          </div>
          <button className="button" onClick={handleCreate} disabled={createLoading}>
            {createLoading ? 'Creating...' : 'Create Application'}
          </button>
        </div>

        {applicationId && (
          <div className="notice">
            Application created: <strong>{applicationId}</strong>
            <div className="actions" style={{ marginTop: '8px' }}>
              <button className="button secondary" onClick={() => navigate(`/application/${applicationId}`)}>
                Open Dashboard
              </button>
            </div>
          </div>
        )}

        <div className="card" style={{ marginTop: 16 }}>
          <div className="header" style={{ marginBottom: 8 }}>
            <div>
              <h2 style={{ margin: 0 }}>Applications</h2>
              <p className="status-text">Latest first</p>
            </div>
            <button className="button secondary" onClick={() => fetchApplications()} disabled={listLoading}>
              {listLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {listLoading ? (
            <p className="status-text">Loading…</p>
          ) : emptyState ? (
            <p className="status-text">No applications yet.</p>
          ) : (
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Application ID</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th style={{ width: 180 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => (
                    <tr key={app.id}>
                      <td className="mono">{app.id}</td>
                      <td>{app.status}</td>
                      <td>{new Date(app.createdAt).toLocaleString()}</td>
                      <td>
                        <div className="actions">
                          <button className="button secondary" onClick={() => void handleView(app.id)}>View</button>
                          <button
                            className="button secondary danger"
                            onClick={() => handleDelete(app.id)}
                            disabled={deletingId === app.id}
                          >
                            {deletingId === app.id ? 'Deleting…' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {notice && <div className="notice">{notice}</div>}
        {error && <div className="error">{error}</div>}
      </div>
    </div>
  );
};

export default HomePage;
