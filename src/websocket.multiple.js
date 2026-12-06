import { configuration } from './env.js';
import { readFileSync } from 'fs';
import { WebSocketServer } from 'ws';
import { spawnFfmpeg } from './ffmpeg.js';
import { createServer } from 'http';
import fs from 'node:fs'
import { streamers, comments } from './storage.js';


const server = createServer();
// 1. Initialize two independent WebSocket servers (no independent port mapping)
const wsStream = new WebSocketServer({ noServer: true });
const wsChat = new WebSocketServer({ noServer: true });


wsStream.on('connection', function connection(ws, req, livestreamId) {

	ws.livestreamId = livestreamId;
	const f = spawnFfmpeg(livestreamId);

	ws.on('message', function message(data) {
		f.stdin.write(Buffer.from(data));
	});

	const handleStreamCleanup = () => {

		//destroy ffmpeg
		if (f && !f.stdin.destroyed) {
			f.stdin.end();
			//remove files
			fs.rm('public/' + ws.livestreamId, { recursive: true, force: true }, (err) => {
				console.log(err)
			})
		}

		//remove uuid streamer lock 
		if (ws.livestreamId) {
			streamers.delete(ws.livestreamId);
			comments.delete(ws.livestreamId)
			console.log(`[Stream] Released lock for: ${ws.livestreamId}`);
			ws.livestreamId = null;
		}

	};

	ws.on('close', handleStreamCleanup);
	ws.on('error', (err) => {
		console.error(`[Stream] Error on ${livestreamId}:`, err.message);
		handleStreamCleanup();
	});
});


wsChat.on('connection', function connection(ws, req, livestreamId) {
	console.log(`[Chat] User joined room: ${livestreamId}`);
	ws.room = livestreamId;
	//send past 50 messages
	ws.send(comments.get(ws.room).join("+++"))
	//on receiving new message
	ws.on('message', function message(data, isBinary) {
		//save the message (last 50 , each max size 256)
		const m = comments.get(ws.room)
		if(!m) {
			//close the chat stream
			ws.close()
			return
		}
		m.push(data.slice(0,256))
		if(m.length > 50){
			m.shift()
		}
		// Broadcast incoming text/messages to everyone else in this chat room
		wsChat.clients.forEach(function each(client) {
			if (client !== ws && client.readyState === 1 && client.room === ws.room) {
				client.send(data);
				
			}
		});
	});

	ws.on('close', () => {
		console.log(`[Chat] User left room: ${livestreamId}`);
	});

	ws.on('error', console.error);
});


server.on('upgrade', function upgrade(request, socket, head) {
	// Split pathname into segments (e.g., "/chat/123-uuid" -> ["", "chat", "123-uuid"])
	const pathSegments = request.url.split('/');
	
	//stream route
	if (pathSegments[1] === 'stream' && pathSegments[2]) {
		const livestreamId = pathSegments[2];

		// CRITICAL CHECK: Block duplicate connections immediately
		if (streamers.has(livestreamId)) {
			console.warn(`[Blocked] Duplicate streaming attempt for UUID: ${livestreamId}`);
			socket.write('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n');
			socket.destroy();
			return;
		}

		// Lock the streaming UUID
		streamers.add(livestreamId);
		comments.set(livestreamId, [])

		wsStream.handleUpgrade(request, socket, head, function done(ws) {
			wsStream.emit('connection', ws, request, livestreamId);
		});
		return;
	}

	//chat route
	if (pathSegments[1] === 'chat' && pathSegments[2]) {
		const livestreamId = pathSegments[2];

		//if there is no stream
		if (!streamers.has(livestreamId)) {
			console.warn(`[Blocked] Duplicate streaming attempt for UUID: ${livestreamId}`);
			socket.write('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n');
			socket.destroy();
			return;
		}

		// No strict lock logic applied here: many users can chat together
		wsChat.handleUpgrade(request, socket, head, function done(ws) {
			wsChat.emit('connection', ws, request, livestreamId);
		});
		return;
	}

	//neither stream nor chat
	socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
	socket.destroy();
});


// Start listening on the port
server.listen(configuration.WS_PORT, () => {
	console.log(`Server listening on port ${configuration.WSS_PORT}`);
});



