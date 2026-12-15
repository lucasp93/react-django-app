// Dates are shown in the local time zone: fix it so the tests give the same results everywhere.
process.env.TZ ||= 'UTC';

/** @type {import('jest').Config} */
export default {
  testEnvironment: '<rootDir>/test/environment.ts',
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  testMatch: ['<rootDir>/src/**/*.test.tsx'],
  transform: {
    '^.+\\.m?[jt]sx?$': ['@swc/jest', { jsc: { transform: { react: { runtime: 'automatic' } } } }],
  },
  // These packages are only published as ES modules.
  transformIgnorePatterns: ['/node_modules/(?!(swiper|dom7|ssr-window)/)'],
  moduleNameMapper: {
    '\\.css$': '<rootDir>/test/style.ts',
    '^swiper/css(/.*)?$': '<rootDir>/test/style.ts',
    // main.tsx imports App.tsx with a .js extension, which Vite resolves.
    '^\\./App\\.js$': '<rootDir>/src/App.tsx',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.test.tsx', '!src/**/*.d.ts'],
  // The data grids are slow in jsdom: more workers are no faster, and starve each other on a busy machine.
  maxWorkers: '50%',
  testTimeout: 90000,
  restoreMocks: true,
};
