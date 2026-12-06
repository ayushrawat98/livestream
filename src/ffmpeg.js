import { spawn } from 'child_process';
import { configuration } from '../env.js';
import fs from 'node:fs';



export function spawnFfmpeg(livestreamId) {

	const ffmpeg = spawn(configuration.FFMPEG, [
		'-hide_banner',
    '-loglevel', 'error',

    '-fflags', '+genpts+discardcorrupt',
    '-analyzeduration', '1000000',
    '-probesize', '1000000',

    '-i', 'pipe:0',

    '-map', '0:v:0',
    '-map', '0:a:0?',

    // Video encoding
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-tune', 'zerolatency',
    '-threads', '2',

    '-pix_fmt', 'yuv420p',
    '-profile:v', 'baseline',

    '-r', '30',
    '-g', '60',
    '-keyint_min', '60',
    '-sc_threshold', '0',

    // Audio encoding
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ac', '2',
    '-ar', '44100',

    // HLS output
    '-f', 'hls',
    '-hls_time', '2',
    '-hls_list_size', '6',
    '-hls_delete_threshold', '3',

    '-hls_segment_type', 'mpegts',

    '-hls_flags',
    'delete_segments+independent_segments+temp_file',

		'public/' + livestreamId + '/' + livestreamId +'.m3u8'
	]);

// '-hls_list_size', '10',
// '-hls_flags', 'delete_segments+omit_endlist+independent_segments+temp_file',
	// const ffmpeg = spawn(configuration.FFMPEG, [

	// 	'-fflags', '+nobuffer+genpts',


	// 	// Input stream from pipe
	// 	'-i', 'pipe:0',

	// 	// NO TRANSCODING (Direct Stream Copy)
	// 	'-c:v', 'copy',
	// 	'-c:a', 'copy',

	// 	// DASH Muxer Configuration
	// 	'-f', 'dash',
	// 	'-seg_duration', '2',             // Target duration for each segment in seconds
	// 	'-window_size', '10',             // Number of segments kept in the manifest
	// 	'-extra_window_size', '10',        // Segments kept on disk before deletion

	// 	'-use_template', '1',
	// 	'-use_timeline', '1',
	// 	'-index_correction', '1',

	// 	'-remove_at_exit', '1',           // Automatically clean up files when stream ends
	// 	'-dash_segment_type', 'webm',      // Modern fragmented MP4 format (.m4s)

	// 	// Output manifest path
	// 	`public/${livestreamId}/${livestreamId}.mpd`
	// ], {
	// 	stdio: ['pipe', 'ignore', 'pipe']
	// });

	// ffmpeg.stderr.on('data', (data) => console.log(`FFmpeg Log: ${data.toString()}`));
	// ffmpeg.stdin.on('error', (err) => console.error('FFmpeg Pipe Error:', err.message));
	return ffmpeg
}

// const ffmpeg = spawn(configuration.FFMPEG, [
// 		 '-hide_banner',
//     '-loglevel', 'warning',

//     '-probesize', '5000000',
//     '-analyzeduration', '1000000',

//     '-i', 'pipe:0',

//     // Video encoding
//     '-c:v', 'libx264',
//     '-preset', 'ultrafast',
//     '-tune', 'zerolatency',
//     '-threads', '2',

//     '-profile:v', 'baseline',
//     '-level', '3.0',
//     '-pix_fmt', 'yuv420p',

//     '-r', '30',
//     '-g', '60',
//     '-keyint_min', '60',
//     '-sc_threshold', '0',

//     // Audio encoding
//     '-c:a', 'aac',
//     '-b:a', '192k',
//     '-ac', '2',
//     '-ar', '48000',

//     '-af', 'aresample=async=1000:first_pts=0',

//     // HLS output
//     '-f', 'hls',
//     '-hls_time', '2',
//     '-hls_list_size', '10',
//     '-hls_delete_threshold', '5',

//     '-hls_segment_type', 'mpegts',

//     '-hls_flags',
//     'delete_segments+independent_segments+temp_file',

// 		'public/' + livestreamId + '/' + livestreamId +'.m3u8'
// 	]);
