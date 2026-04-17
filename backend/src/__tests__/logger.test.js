const logger = require('../utils/logger');

describe('logger 测试', () => {
  let consoleSpy;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (consoleSpy) consoleSpy.mockRestore();
  });

  describe('error 方法', () => {
    test('应输出错误日志', () => {
      consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      logger.error('测试错误');
      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toContain('[ERROR] 测试错误');
    });

    test('应包含meta信息', () => {
      consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const meta = { detail: '错误详情' };
      logger.error('测试错误', meta);
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[ERROR] 测试错误'),
        meta
      );
    });
  });

  describe('warn 方法', () => {
    test('应输出警告日志', () => {
      consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      logger.warn('测试警告');
      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toContain('[WARN] 测试警告');
    });

    test('应包含meta信息', () => {
      consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      logger.warn('测试警告', { code: 400 });
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[WARN] 测试警告'),
        { code: 400 }
      );
    });
  });

  describe('info 方法', () => {
    test('应输出信息日志', () => {
      consoleSpy = jest.spyOn(console, 'info').mockImplementation();
      logger.info('测试信息');
      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toContain('[INFO] 测试信息');
    });
  });

  describe('debug 方法', () => {
    test('应输出调试日志', () => {
      jest.resetModules();
      jest.doMock('../config', () => ({ logLevel: 'debug' }));
      const loggerWithDebug = require('../utils/logger');
      consoleSpy = jest.spyOn(console, 'debug').mockImplementation();
      loggerWithDebug.debug('测试调试');
      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toContain('[DEBUG] 测试调试');
      jest.dontMock('../config');
    });
  });

  describe('日志级别控制', () => {
    test('error级别时不应输出warn日志', () => {
      jest.resetModules();
      jest.doMock('../config', () => ({ logLevel: 'error' }));
      const loggerWithErrorLevel = require('../utils/logger');
      
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation();
      loggerWithErrorLevel.warn('不应输出');
      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
      
      jest.dontMock('../config');
    });

    test('warn级别时不应输出info日志', () => {
      jest.resetModules();
      jest.doMock('../config', () => ({ logLevel: 'warn' }));
      const loggerWithWarnLevel = require('../utils/logger');
      
      const infoSpy = jest.spyOn(console, 'info').mockImplementation();
      loggerWithWarnLevel.info('不应输出');
      expect(infoSpy).not.toHaveBeenCalled();
      infoSpy.mockRestore();
      
      jest.dontMock('../config');
    });

    test('info级别时不应输出debug日志', () => {
      jest.resetModules();
      jest.doMock('../config', () => ({ logLevel: 'info' }));
      const loggerWithInfoLevel = require('../utils/logger');
      
      const debugSpy = jest.spyOn(console, 'debug').mockImplementation();
      loggerWithInfoLevel.debug('不应输出');
      expect(debugSpy).not.toHaveBeenCalled();
      debugSpy.mockRestore();
      
      jest.dontMock('../config');
    });

    test('debug级别时应输出所有日志', () => {
      jest.resetModules();
      jest.doMock('../config', () => ({ logLevel: 'debug' }));
      const loggerWithDebugLevel = require('../utils/logger');
      
      const errorSpy = jest.spyOn(console, 'error').mockImplementation();
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation();
      const infoSpy = jest.spyOn(console, 'info').mockImplementation();
      const debugSpy = jest.spyOn(console, 'debug').mockImplementation();
      
      loggerWithDebugLevel.error('error日志');
      loggerWithDebugLevel.warn('warn日志');
      loggerWithDebugLevel.info('info日志');
      loggerWithDebugLevel.debug('debug日志');
      
      expect(errorSpy).toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalled();
      expect(infoSpy).toHaveBeenCalled();
      expect(debugSpy).toHaveBeenCalled();
      
      errorSpy.mockRestore();
      warnSpy.mockRestore();
      infoSpy.mockRestore();
      debugSpy.mockRestore();
      
      jest.dontMock('../config');
    });
  });
});
