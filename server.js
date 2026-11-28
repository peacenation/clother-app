const { createServer } = require('http');
const next = require('next');

const port = process.env.PORT || 3000;
const hostname = '0.0.0.0';

const app = next({
  dev: false,
  dir: __dirname, // don't depend on the working directory Passenger starts in
  hostname,
  port
});

const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => {
    handle(req, res);
  }).listen(port, hostname, () => {
    console.log(`CLOTHER running on port ${port}`);
  });
});
