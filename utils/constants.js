exports.STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

// Allowed status moves. Anything not listed here is rejected.
exports.NEXT = {
  Requested: ['Accepted', 'Cancelled'],
  Accepted: ['On the way', 'Cancelled'],
  'On the way': ['In Progress'],
  'In Progress': ['Completed'],
  Completed: [],
  Cancelled: [],
};

exports.COMMISSION_RATE = Number(process.env.COMMISSION_RATE || 0.1);
exports.WELCOME_BONUS = 5000; // simulated starting balance for new customers
