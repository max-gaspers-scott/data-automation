import './App.css';
import { useState, useEffect, useCallback } from 'react';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8081';

// ---- API helpers ----

async function apiFetch(path, options) {
  const res = await fetch(`${API_URL}${path}`, options);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function fetchClients() {
  return apiFetch('/api/get_clients');
}

function addClient(data) {
  return apiFetch('/api/post_client', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

function fetchVehicles(clientId) {
  return apiFetch(`/api/get_vehicle?client_id=${clientId}`);
}

function addVehicle(data) {
  return apiFetch('/api/post_vehicle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

function fetchHomes(clientId) {
  return apiFetch(`/api/get_home?client_id=${clientId}`);
}

function addHome(data) {
  return apiFetch('/api/post_home', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

// Normalise any response shape into an array
function toArray(data) {
  if (Array.isArray(data)) return data;
  if (data && data.status === 'success' && Array.isArray(data.data)) return data.data;
  if (data && data.status === 'success' && data.payload) return [data.payload];
  if (data && data.res === 'success' && data.data) return Array.isArray(data.data) ? data.data : [data.data];
  return [];
}

// ---- Clients Page ----

function ClientsPage({ onSelectClient }) {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const loadClients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchClients();
      setClients(toArray(data));
    } catch (e) {
      setError('Failed to load clients: ' + e.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadClients(); }, [loadClients]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.email) { setFormError('Email is required.'); return; }
    setFormLoading(true);
    setFormError('');
    try {
      await addClient({ client_id: crypto.randomUUID(), name: form.name, email: form.email, phone: form.phone });
      setForm({ name: '', email: '', phone: '' });
      setShowForm(false);
      await loadClients();
    } catch (e) {
      setFormError('Failed to add client: ' + e.message);
    }
    setFormLoading(false);
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Clients</h1>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={loadClients} disabled={loading} title="Refresh list">
            {loading ? '…' : '↻ Refresh'}
          </button>
          <button className="btn btn-primary" onClick={() => { setShowForm(f => !f); setFormError(''); }}>
            {showForm ? 'Cancel' : '+ Add Client'}
          </button>
        </div>
      </div>

      {showForm && (
        <form className="form-card" onSubmit={handleAdd}>
          <h2 className="form-title">New Client</h2>
          {formError && <p className="msg-error">{formError}</p>}
          <label className="field-label">Name</label>
          <input className="field-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Full name" />
          <label className="field-label">Email <span className="required">*</span></label>
          <input className="field-input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" required />
          <label className="field-label">Phone</label>
          <input className="field-input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Phone number" />
          <button className="btn btn-primary btn-submit" type="submit" disabled={formLoading}>
            {formLoading ? 'Adding…' : 'Add Client'}
          </button>
        </form>
      )}

      {error && <p className="msg-error">{error}</p>}
      {loading && <p className="msg-info">Loading clients…</p>}
      {!loading && clients.length === 0 && !error && <p className="msg-empty">No clients yet. Add one above.</p>}

      <div className="list">
        {clients.map(client => (
          <div key={client.client_id} className="list-item clickable" onClick={() => onSelectClient(client)}>
            <div className="list-item-body">
              <span className="list-item-title">{client.name || '(No Name)'}</span>
              <span className="list-item-sub">{client.email}{client.phone ? ` · ${client.phone}` : ''}</span>
            </div>
            <span className="chevron">›</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Vehicles Section ----

function VehiclesSection({ clientId }) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ license_number: '', model: '', year: '' });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchVehicles(clientId);
      setVehicles(toArray(data));
    } catch (e) {
      setError('Failed to load vehicles: ' + e.message);
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.license_number) { setFormError('License number is required.'); return; }
    setFormLoading(true);
    setFormError('');
    try {
      await addVehicle({
        vehicle_id: crypto.randomUUID(),
        client_id: clientId,
        license_number: form.license_number,
        model: form.model || null,
        year: form.year ? parseInt(form.year, 10) : null,
      });
      setForm({ license_number: '', model: '', year: '' });
      setShowForm(false);
      await load();
    } catch (e) {
      setFormError('Failed to add vehicle: ' + e.message);
    }
    setFormLoading(false);
  };

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">🚗 Vehicles</h2>
        <div className="header-actions">
          <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading} title="Refresh">
            {loading ? '…' : '↻ Refresh'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => { setShowForm(f => !f); setFormError(''); }}>
            {showForm ? 'Cancel' : '+ Add Vehicle'}
          </button>
        </div>
      </div>

      {showForm && (
        <form className="form-card" onSubmit={handleAdd}>
          {formError && <p className="msg-error">{formError}</p>}
          <label className="field-label">License Number <span className="required">*</span></label>
          <input className="field-input" value={form.license_number} onChange={e => setForm({ ...form, license_number: e.target.value })} placeholder="e.g. ABC-1234" required />
          <label className="field-label">Model</label>
          <input className="field-input" value={form.model} onChange={e => setForm({ ...form, model: e.target.value })} placeholder="e.g. Toyota Camry" />
          <label className="field-label">Year</label>
          <input className="field-input" type="number" value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} placeholder="e.g. 2023" />
          <button className="btn btn-primary btn-submit" type="submit" disabled={formLoading}>
            {formLoading ? 'Adding…' : 'Add Vehicle'}
          </button>
        </form>
      )}

      {error && <p className="msg-error">{error}</p>}
      {loading && <p className="msg-info">Loading vehicles…</p>}
      {!loading && vehicles.length === 0 && !error && <p className="msg-empty">No vehicles yet.</p>}

      <div className="list">
        {vehicles.map(v => (
          <div key={v.vehicle_id} className="list-item">
            <div className="list-item-body">
              <span className="list-item-title">{v.model || '(Unknown model)'}</span>
              <span className="list-item-sub">{v.license_number}{v.year ? ` · ${v.year}` : ''}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Homes Section ----

function HomesSection({ clientId }) {
  const [homes, setHomes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ address: '', square_footage: '' });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchHomes(clientId);
      setHomes(toArray(data));
    } catch (e) {
      setError('Failed to load homes: ' + e.message);
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.address) { setFormError('Address is required.'); return; }
    setFormLoading(true);
    setFormError('');
    try {
      await addHome({
        home_id: crypto.randomUUID(),
        client_id: clientId,
        address: form.address,
        square_footage: form.square_footage ? parseInt(form.square_footage, 10) : null,
      });
      setForm({ address: '', square_footage: '' });
      setShowForm(false);
      await load();
    } catch (e) {
      setFormError('Failed to add home: ' + e.message);
    }
    setFormLoading(false);
  };

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">🏠 Homes</h2>
        <div className="header-actions">
          <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading} title="Refresh">
            {loading ? '…' : '↻ Refresh'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => { setShowForm(f => !f); setFormError(''); }}>
            {showForm ? 'Cancel' : '+ Add Home'}
          </button>
        </div>
      </div>

      {showForm && (
        <form className="form-card" onSubmit={handleAdd}>
          {formError && <p className="msg-error">{formError}</p>}
          <label className="field-label">Address <span className="required">*</span></label>
          <input className="field-input" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="123 Main St, City, State" required />
          <label className="field-label">Square Footage</label>
          <input className="field-input" type="number" value={form.square_footage} onChange={e => setForm({ ...form, square_footage: e.target.value })} placeholder="e.g. 1500" />
          <button className="btn btn-primary btn-submit" type="submit" disabled={formLoading}>
            {formLoading ? 'Adding…' : 'Add Home'}
          </button>
        </form>
      )}

      {error && <p className="msg-error">{error}</p>}
      {loading && <p className="msg-info">Loading homes…</p>}
      {!loading && homes.length === 0 && !error && <p className="msg-empty">No homes yet.</p>}

      <div className="list">
        {homes.map(h => (
          <div key={h.home_id} className="list-item">
            <div className="list-item-body">
              <span className="list-item-title">{h.address}</span>
              {h.square_footage && <span className="list-item-sub">{h.square_footage.toLocaleString()} sq ft</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Client Detail Page ----

function ClientDetailPage({ client, onBack }) {
  return (
    <div className="page">
      <div className="page-header">
        <button className="btn btn-back" onClick={onBack}>‹ Back</button>
        <h1 className="page-title">{client.name || client.email}</h1>
      </div>
      <div className="client-info">
        <p><strong>Email:</strong> {client.email}</p>
        {client.phone && <p><strong>Phone:</strong> {client.phone}</p>}
      </div>
      <VehiclesSection clientId={client.client_id} />
      <HomesSection clientId={client.client_id} />
    </div>
  );
}

// ---- App ----

function App() {
  const [view, setView] = useState('clients');
  const [selectedClient, setSelectedClient] = useState(null);

  const handleSelectClient = (client) => {
    setSelectedClient(client);
    setView('client-detail');
  };

  const handleBack = () => {
    setSelectedClient(null);
    setView('clients');
  };

  return (
    <div className="App">
      {view === 'clients' && <ClientsPage onSelectClient={handleSelectClient} />}
      {view === 'client-detail' && selectedClient && (
        <ClientDetailPage client={selectedClient} onBack={handleBack} />
      )}
    </div>
  );
}

export default App;
