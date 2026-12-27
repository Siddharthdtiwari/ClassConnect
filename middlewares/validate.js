const validate = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body);
    next();
  } catch (error) {
    const issues = error.issues || error.errors || [];
    console.error("Zod Validation Error:", issues.map((i) => (i.path || []).join('.') + ': ' + i.message).join('; '));
    
    // Check if it's an API route or Web route
    if (req.originalUrl.startsWith('/api/') || req.headers.accept?.includes('application/json')) {
      return res.status(400).json({ 
        error: "Validation failed", 
        details: issues.map((i) => ({ path: (i.path || []).join('.'), message: i.message })) 
      });
    }

    // For EJS web routes
    return res.status(400).send(`Input Validation Failed: ${issues.map(e => String(e.message).replace(/[<>&]/g, '')).join(', ')} <a href="javascript:history.back()">Go back</a>`);
  }
};

module.exports = validate;
