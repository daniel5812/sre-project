const API_BASE = `http://${window.location.hostname}:4000`;

function showMessage(text) {
  document.getElementById('message').textContent = text;
}

function getToken() {
  return localStorage.getItem('token');
}

async function login() {
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;

  try {
    const response = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (response.ok) {
      localStorage.setItem('token', data.token);
      showMessage('Login OK');
    } else {
      showMessage('Login failed: ' + data.error);
    }
  } catch (error) {
    showMessage('Error: ' + error.message);
  }
}

async function loadItems() {
  const token = getToken();

  try {
    const response = await fetch(`${API_BASE}/items`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (response.ok) {
      const items = await response.json();
      const list = document.getElementById('items');
      list.innerHTML = '';

    items.forEach(item => {
      const li = document.createElement('li');

      const text = document.createElement('span');
      text.textContent = item.name + ' (' + item.status + ') ';

      const button = document.createElement('button');
      button.textContent = 'Delete';
      button.onclick = () => deleteItem(item.id);

      li.appendChild(text);
      li.appendChild(button);
      list.appendChild(li);
    });
    } else {
      showMessage('Failed to load items');
    }
  } catch (error) {
    showMessage('Error: ' + error.message);
  }
}

async function addItem() {
  const name = document.getElementById('itemName').value;
  const token = getToken();

  if (!name) {
    showMessage('Item name required');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ name })
    });

    if (response.ok) {
      showMessage('Item added');
      document.getElementById('itemName').value = '';
      loadItems();
    } else {
      showMessage('Failed to add item');
    }
  } catch (error) {
    showMessage('Error: ' + error.message);
  }
}

async function deleteItem(id) {
  const token = getToken();

  try {
    const response = await fetch(`${API_BASE}/items/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (response.ok) {
      showMessage('Item deleted');
      loadItems();
    } else {
      showMessage('Failed to delete item');
    }
  } catch (error) {
    showMessage('Error: ' + error.message);
  }
}
