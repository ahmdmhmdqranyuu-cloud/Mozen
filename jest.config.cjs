/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'jsdom',
  rootDir: '.',
  testMatch: ['<rootDir>/src/tests/jest/**/*.test.ts?(x)'],
  setupFilesAfterEnv: ['<rootDir>/src/tests/setupJest.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  transform: {
    '^.+\\.(ts|tsx|js|jsx)$': '<rootDir>/src/tests/esbuildJestTransformer.cjs',
  },
  transformIgnorePatterns: ['/node_modules/'],
  moduleNameMapper: {
    '\\.(css|less|scss|sass)$': '<rootDir>/src/tests/styleMock.cjs',
    '^@/(.*)$': '<rootDir>/$1',
  },
};
