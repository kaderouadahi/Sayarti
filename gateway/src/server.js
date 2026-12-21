const { createApp } = require('./app');
createApp().listen(process.env.GATEWAY_PORT);
