const { Assessment, User, AuthCode } = require('../models')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { AppError, NotFoundError } = require('../middleware/errorHandler')

const { FORBIDDEN } = HTTP_STATUS

async function generateShareData(id, visitorId, protocol, host, type) {
  const assessment = await Assessment.findByPk(id, {
    include: [
      { model: User, as: 'user', attributes: ['id', 'visitorId'] },
      { model: AuthCode, as: 'authCode', attributes: ['id', 'code', 'version'] }
    ]
  })

  if (!assessment) {
    throw new NotFoundError(ERROR_MESSAGES.ASSESSMENT_NOT_EXIST)
  }

  if (!assessment.user || assessment.user.visitorId !== visitorId) {
    throw new AppError(FORBIDDEN, FORBIDDEN, ERROR_MESSAGES.NO_PERMISSION_TO_ACCESS_ASSESSMENT)
  }

  return {
    assessmentId: assessment.id,
    version: assessment.version,
    typeResult: assessment.typeResult,
    score: assessment.score,
    createdAt: assessment.createdAt,
    shareUrl: `${protocol}://${host}/report/${id}`,
    type
  }
}

module.exports = {
  generateShareData
}
