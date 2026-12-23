// Pase del propietario. El código personal vive solo en Vercel (variable CODIGO_PERSONAL): ni en la web ni en el repositorio.
// POST { codigo } → { pase } si acierta · POST { pase } → comprueba que sigue valiendo. Al cambiar el código caducan los pases.
// Sin la variable, o con menos de 10 caracteres, no entra nadie.
const { createHmac, createHash, timingSafeEqual } = require('node:crypto');
const huella = s => createHash('sha256').update(String(s)).digest();
const igual = (a, b) => timingSafeEqual(huella(a), huella(b));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'metodo' });
  const codigo = (process.env.CODIGO_PERSONAL || '').trim();
  if (codigo.length < 10) return res.status(503).json({ error: 'sin-configurar' });
  let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch (e) {}
  b = b || {};
  const pase = createHmac('sha256', codigo).update('pendientes3d-pase-v1').digest('hex');
  if (typeof b.codigo === 'string' && igual(b.codigo.trim(), codigo)) return res.status(200).json({ pase });
  if (typeof b.pase === 'string' && igual(b.pase, pase)) return res.status(200).json({ pase });
  await new Promise(r => setTimeout(r, 1000));      // frena los intentos a ciegas
  return res.status(401).json({ error: 'codigo' });
};
