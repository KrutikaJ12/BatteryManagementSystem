require('dotenv').config();
const express = require('express');
const cors = require('cors');
const batteryRoutes = require('./routes/batteryOperations.routes');

const app = express();
app.use(cors());
app.use(express.json());

/*
  Replace this demo middleware with your application's existing JWT middleware.
  It must set req.user.CustomerID (or customer_id/customerId). UserID is optional.
*/
app.use((req, _res, next) => {
  if (!req.user && process.env.NODE_ENV !== 'production') {
    const customer = req.header('x-dev-customer-id');
    const user = req.header('x-dev-user-id');
    if (customer) req.user = { CustomerID: Number(customer), UserID: user ? Number(user) : null };
  }
  next();
});

app.use('/api/battery-operations', batteryRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  const sqlNumber = err?.number ?? err?.originalError?.info?.number;
  let status = err.statusCode || 500;
  if ([51100,51101,51102,51103,51104,51105,51106].includes(sqlNumber)) status = 409;
  res.status(status).json({
    message: err.message || 'Unexpected server error.',
    code: sqlNumber || undefined
  });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`Battery Operations API listening on ${port}`));
