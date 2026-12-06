import { spawn } from 'child_process';
import { configuration } from '../env.js';
import fs from 'node:fs';



export function spawnFfmpeg(livestreamId) {

	const ffmpeg = spawn(configuration.FFMPEG, [
		'-probesize', '32',
		'-analyzeduration', '0',
		'-fflags', '+nobuffer+flush_packets',

		'-i', 'pipe:0',
		'-threads', '1',
		'-c:v', 'libx264',
		'-preset', 'ultrafast',
		'-tune', 'zerolatency',
		'-forced-idr', '1',
		'-sc_threshold', '0',
		'-profile:v', 'baseline',
		'-level', '3.0',
		'-pix_fmt', 'yuv420p',

		'-vsync', 'passthrough',

		// ==========================================
		// KARAOKE AUDIO ENCODING TUNING
		// ==========================================
		'-c:a', 'aac',
		'-b:a', '320k',                  // High-fidelity audio bitrate allocation
		'-ac', '2',                      // Maintain explicit stereo processing (2 channels)
		'-ar', '48000',                  // Lock sample rate to match the 48kHz frontend input

		// Smoothly manages micro-gaps in the 300ms chunks without introducing metallic artifacts
		'-af', 'aresample=async=1000:min_hard_comp=0.010000:first_pts=0',
		// ==========================================

		'-g', '30',
		'-keyint_min', '30',
		'-f', 'hls',
		'-hls_time', '1',
		'-hls_list_size', '50',
		'-hls_flags', 'delete_segments+independent_segments+temp_file',
		'-hls_delete_threshold', '5',
		
		'-hls_segment_type', 'mpegts',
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