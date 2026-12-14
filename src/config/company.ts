import stamp from '../../images/stamp.png'

export const company = {
  name: 'CodeTech Digital Solutions',
  appName: 'Quotiva DS',
  appBy: 'CodeTech DS Systems',
  tagline: 'Innovation Meets Quality',
  phones: ['+260977339452', '+260772302337'],
  email: 'codetechdigitalsolution@gmail.com',
  bank: {
    accountName: 'THE CODETECH DIGITAL SOLUTIONS',
    name: 'Access Bank',
    accountNumber: '0496719455016',
    branch: 'Acacia Park',
    branchCode: '049',
    city: 'Lusaka, Zambia',
  },
  logo: '/logo.png',
  logoTagline: '/logo-tagline.jpg',
  stamp,
  currency: {
    code: 'ZMW',
    symbol: 'K',
    name: 'Zambian Kwacha',
    major: 'Kwacha',
    minor: 'Ngwee',
  },
  defaultVatRate: 16,
} as const
