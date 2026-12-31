// Sends the contact form to supabase/functions/contact without leaving the page.
{
  const form = document.getElementById('write'), note = document.getElementById('note'), button = form.querySelector('button');
  const say = (t, bad) => { note.textContent = t; note.hidden = !t; note.className = bad ? 'bad' : ''; };
  form.onsubmit = async e => {
    e.preventDefault(); say(''); button.disabled = true; button.textContent = 'Sending';
    try {
      const res = await fetch('https://tmrgqcvvxwqockxzgfmy.supabase.co/functions/v1/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const d = await res.json();
      if (d.ok) { form.reset(); say('Thank you. Your message was sent.'); } else say(d.error || 'Your message could not be sent. Please try again.', true);
    } catch (x) { say('Your message could not be sent. Check your connection and try again.', true); }
    button.disabled = false; button.textContent = 'Send message';
  };
}
