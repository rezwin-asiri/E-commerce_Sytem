const fs = require('fs');
const path = require('path');
const swaggerUi = require('swagger-ui-express');

const swaggerJsonPath = path.join(__dirname, '..', 'docs', 'swagger.json');

const getSwaggerDocument = () => {
  const raw = fs.readFileSync(swaggerJsonPath, 'utf8');
  return JSON.parse(raw);
};

const setupSwagger = (app) => {
  app.use(
    '/api-docs',
    swaggerUi.serve,
    (req, res, next) => {
      const spec = getSwaggerDocument();
      const dynamicSpec = {
        ...spec,
        servers: [
          {
            url: `${req.protocol}://${req.get('host')}`,
            description: 'Current API Server',
          },
        ],
      };
      return swaggerUi.setup(dynamicSpec, {
        explorer: true,
        customSiteTitle: 'E-Commerce Backend API & Data Warehouse Docs',
      })(req, res, next);
    }
  );
};

module.exports = {
  setupSwagger,
  getSwaggerDocument,
};
