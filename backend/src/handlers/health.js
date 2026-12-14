
export const handler = async () => {
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      status: "OK",
      message: "canaryOps API running",
      timestamp: new Date().toISOString()
    })
  };
};
