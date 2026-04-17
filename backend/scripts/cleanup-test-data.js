const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })

const { sequelize, User, AuthCode, Assessment, Admin } = require('../src/models')
const { Op } = require('sequelize')

async function cleanupTestData() {
  const transaction = await sequelize.transaction()

  try {
    console.log('[Cleanup] Starting database cleanup for test data...')

    const testUsers = await User.findAll({
      where: { visitorId: { [Op.like]: 'TEST_%' } },
      attributes: ['id', 'visitorId'],
      transaction
    })
    const testUserIds = testUsers.map(u => u.id)
    console.log(`[Cleanup] Found ${testUsers.length} test users`)

    if (testUserIds.length > 0) {
      const testAssessments = await Assessment.findAll({
        where: { userId: { [Op.in]: testUserIds } },
        attributes: ['id'],
        transaction
      })
      const testAssessmentIds = testAssessments.map(a => a.id)
      console.log(`[Cleanup] Found ${testAssessments.length} test assessments`)

      if (testAssessmentIds.length > 0) {
        await Assessment.update(
          { comboChildId: null, comboParentId: null },
          {
            where: {
              [Op.or]: [
                { comboChildId: { [Op.in]: testAssessmentIds } },
                { comboParentId: { [Op.in]: testAssessmentIds } }
              ]
            },
            transaction
          }
        )

        await AuthCode.update(
          { assessmentId: null, status: 'unused', usedAt: null, childUsedAt: null, parentUsedAt: null },
          {
            where: { assessmentId: { [Op.in]: testAssessmentIds } },
            transaction
          }
        )

        const deletedAssessments = await Assessment.destroy({
          where: { id: { [Op.in]: testAssessmentIds } },
          transaction
        })
        console.log(`[Cleanup] Deleted ${deletedAssessments} test assessments`)
      }

      const deletedUsers = await User.destroy({
        where: { id: { [Op.in]: testUserIds } },
        transaction
      })
      console.log(`[Cleanup] Deleted ${deletedUsers} test users`)
    }

    const deletedAuthCodes = await AuthCode.destroy({
      where: { code: { [Op.like]: 'TEST_%' } },
      transaction
    })
    console.log(`[Cleanup] Deleted ${deletedAuthCodes} test auth codes`)

    const deletedAdmins = await Admin.destroy({
      where: {
        username: { [Op.like]: 'TEST_%' },
        isSuperAdmin: false
      },
      transaction
    })
    console.log(`[Cleanup] Deleted ${deletedAdmins} test admin accounts`)

    await transaction.commit()
    console.log('[Cleanup] Database cleanup completed successfully.')
  } catch (error) {
    await transaction.rollback()
    console.error('[Cleanup] Database cleanup failed:', error.message)
    console.error(error.stack)
    process.exitCode = 1
  } finally {
    await sequelize.close()
  }
}

cleanupTestData()
