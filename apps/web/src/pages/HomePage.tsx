import { useState } from 'react';
import { createApplication } from '../api';
import { useNavigate } from 'react-router-dom';

const HomePage = () => {
  const [loading, setLoading] = useState(false);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createApplication();
      setApplicationId(res.applicationId);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="card">
        <div className="header">
          <div>
            <h1 className="title">Credit Risk Engine</h1>
            <p className="subtitle">Create an application and stream risk scores in seconds.</p>
          </div>
          <button className="button" onClick={handleCreate} disabled={loading}>
            {loading ? 'Creating...' : 'Create Application'}
          </button>
        </div>

        {applicationId && (
          <div className="notice">
            Application created: <strong>{applicationId}</strong>
            <div className="actions" style={{ marginTop: '8px' }}>
              <button
                className="button secondary"
                onClick={() => navigate(`/application/${applicationId}`)}
              >
                Open Dashboard
              </button>
            </div>
          </div>
        )}

        {error && <div className="error">{error}</div>}
      </div>
    </div>
  );
};

export default HomePage;
