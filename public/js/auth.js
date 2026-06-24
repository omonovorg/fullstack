// Auth file for handling the login workflow

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  const errorAlert = document.getElementById('error-alert');
  const errorText = document.getElementById('error-text');

  // If already logged in, redirect to dashboard
  const user = getUser();
  if (user) {
    window.location.href = '/dashboard';
    return;
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;

      // Hide previous errors
      errorAlert.classList.add('d-none');

      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Invalid email or password.');
        }

        // Save session
        setSession(data.token, data.user);

        // Redirect based on user role
        window.location.href = '/dashboard';
      } catch (err) {
        console.error('Login error:', err);
        errorText.innerText = err.message || 'Server error. Please try again.';
        errorAlert.classList.remove('d-none');
      }
    });
  }
});
