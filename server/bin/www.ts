#!/usr/bin/env node
/**
 * Module dependencies.
 */

import app from '../app'
import Debug from 'debug'
import http from 'http'

const debug = Debug('demo:server')

/**
 * Get port from environment and store in Express.
 */

var port = normalizePort(process.env.PORT || '3000')
const listenHost =
  process.env.LISTEN_HOST || (process.env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0')

var server = http.createServer(app.callback())

if (typeof port === 'number') {
  server.listen(port, listenHost)
} else {
  server.listen(port)
}
server.on('error', onError)
server.on('listening', onListening)

/**
 * Normalize a port into a number, string, or false.
 */

function normalizePort(val: string) {
  var port = parseInt(val, 10)

  if (isNaN(port)) {
    // named pipe
    return val
  }

  if (port >= 0) {
    // port number
    return port
  }

  return false
}

/**
 * Event listener for HTTP server "error" event.
 */

function onError(error: NodeJS.ErrnoException) {
  if (error.syscall !== 'listen') {
    throw error
  }

  var bind = typeof port === 'string' ? 'Pipe ' + port : 'Port ' + port

  // handle specific listen errors with friendly messages
  switch (error.code) {
    case 'EACCES':
      console.error(bind + ' requires elevated privileges')
      process.exit(1)
      break
    case 'EADDRINUSE':
      console.error(bind + ' is already in use')
      process.exit(1)
      break
    default:
      throw error
  }
}

/**
 * Event listener for HTTP server "listening" event.
 */

function onListening() {
  var addr = server.address()
  var bind = typeof addr === 'string' ? 'pipe ' + addr : 'port ' + (addr ? addr.port : '')
  debug('Listening on ' + listenHost + ' ' + bind)
  console.log(`Listening on ${listenHost}:${typeof addr === 'object' && addr ? addr.port : port}`)
}
