// Constants index - re-export all constants
const HTTP_STATUS = require('./httpStatus')
const ERROR_MESSAGES = require('./errorMessages')
const ASSESSMENT = require('./assessment')

module.exports = {
  HTTP_STATUS,
  ERROR_MESSAGES,
  ...ASSESSMENT
}