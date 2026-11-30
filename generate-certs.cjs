/**
 * Скрипт генерации самоподписанных SSL-сертификатов с расширением Subject Alternative Name (SAN)
 * для localhost, 127.0.0.1 и всех локальных IP адресов машины.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const selfsigned = require('selfsigned');

async function generateCerts() {
  const certDir = path.join(__dirname, 'certs');
  if (!fs.existsSync(certDir)) {
    fs.mkdirSync(certDir, { recursive: true });
  }

  const ips = ['127.0.0.1'];
  const interfaces = os.networkInterfaces();
  for (const name in interfaces) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }

  console.log('📌 Найденные IP-адреса для включения в SSL SAN:', ips);

  const attrs = [
    { name: 'commonName', value: 'Chemlab PWA Localhost' },
    { name: 'countryName', value: 'RU' },
    { name: 'organizationName', value: 'BMSTU Lab' },
    { shortName: 'OU', value: 'Chemistry Department' }
  ];

  const altNames = [
    { type: 2, value: 'localhost' },
    ...ips.map(ip => ({ type: 7, ip: ip }))
  ];

  const pems = await selfsigned.generate(attrs, {
    algorithm: 'sha256',
    days: 365,
    keySize: 2048,
    extensions: [{
      name: 'subjectAltName',
      altNames: altNames
    }]
  });

  const certPath = path.join(certDir, 'cert.pem');
  const keyPath = path.join(certDir, 'key.pem');

  fs.writeFileSync(certPath, pems.cert);
  fs.writeFileSync(keyPath, pems.private);

  console.log('✅ SSL сертификаты успешно созданы:');
  console.log('   📄 Сертификат:   certs/cert.pem');
  console.log('   🔑 Приватный ключ: certs/key.pem\n');
}

generateCerts().catch(err => {
  console.error('❌ Ошибка генерации сертификатов:', err);
  process.exit(1);
});
