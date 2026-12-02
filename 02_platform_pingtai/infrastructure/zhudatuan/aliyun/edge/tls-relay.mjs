import net from 'node:net';
net.createServer(client => {
 const upstream = net.connect(8443, '172.30.0.1');
 client.pipe(upstream); upstream.pipe(client);
 client.on('error', () => upstream.destroy());
 upstream.on('error', () => client.destroy());
 client.on('close', () => upstream.destroy());
 upstream.on('close', () => client.destroy());
}).listen(8443, '0.0.0.0');
