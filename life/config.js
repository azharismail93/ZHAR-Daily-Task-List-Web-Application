// The personal edition: all seven days, no customers, and friendlier words.
const APP = {
  space: 'life', weekends: true, customers: false, hours: [9, 21],
  words: ['Important', 'Doing it', 'Done'],
  theme: { fresh: ['Fresh', '#e1f3f0', '#ffffff', '#0b6b66'] },
  intro: 'Sign in to see your days. It’s the same email and password as your work tasks.',
  // The line under the date
  sub(total, done, day, today) {
    const left = total - done, things = n => n + (n === 1 ? ' thing' : ' things');
    if (day < today) return total ? done + ' of ' + total + ' done' : 'Nothing was planned';
    if (day > today) return total ? things(total) + ' planned' : 'Wide open so far';
    if (!total) return 'Nothing on your list. What’s on your mind?';
    if (!left) return 'All done. Enjoy the rest of your day!';
    return done ? done + ' done, ' + left + ' to go. Nice work!' : things(left) + ' to do today';
  }
};
