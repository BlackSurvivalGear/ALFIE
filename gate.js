'use strict';

// Novelty only: edit this value to change Alfie's password.
// This is client-side and must never be used to protect private data.
const WORLD_PASSWORD = '123456';

const home = document.getElementById('home');
const discover = document.getElementById('discover');
const openGate = document.getElementById('open-gate');
const form = document.getElementById('password-gate');
const password = document.getElementById('world-password');
const feedback = document.getElementById('password-feedback');

function clearPassword() {
  password.value = '';
  password.removeAttribute('aria-invalid');
  feedback.textContent = '';
}

function closeGate() {
  clearPassword();
  form.hidden = true;
  openGate.hidden = false;
}

function returnHome(event) {
  event.preventDefault();
  discover.hidden = true;
  home.hidden = false;
  closeGate();
  openGate.focus();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

openGate.addEventListener('click', () => {
  clearPassword();
  openGate.hidden = true;
  form.hidden = false;
  password.focus();
});

document.getElementById('cancel-gate').addEventListener('click', () => {
  closeGate();
  openGate.focus();
});

password.addEventListener('input', () => {
  password.removeAttribute('aria-invalid');
  feedback.textContent = '';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (password.value !== WORLD_PASSWORD) {
    password.setAttribute('aria-invalid', 'true');
    feedback.textContent = 'Not quite. Give it another try!';
    password.focus();
    password.select();
    return;
  }
  closeGate();
  home.hidden = true;
  discover.hidden = false;
  document.getElementById('discover-title').focus();
  window.scrollTo({ top: 0, behavior: 'instant' });
});

document.getElementById('back-home').addEventListener('click', returnHome);
document.getElementById('home-link').addEventListener('click', returnHome);
