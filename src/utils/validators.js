const Joi = require('joi');

const createUrlSchema = Joi.object({
  originalUrl: Joi.string().uri({ scheme: ['http', 'https'] }).required().messages({
    'string.uri': 'Must be a valid HTTP or HTTPS URL',
    'any.required': 'originalUrl is required',
  }),
  customAlias: Joi.string().alphanum().min(3).max(30).optional().allow('', null),
  ttlDays: Joi.number().integer().min(1).max(365).optional(),
  createdBy: Joi.string().max(100).optional(),
});

function validateCreateUrl(data) {
  return createUrlSchema.validate(data, { abortEarly: false });
}

module.exports = { validateCreateUrl };
