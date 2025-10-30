// background.js (MV3 service worker)

// Notification management
const notificationQueue = [];
const MAX_NOTIFICATIONS = 3;
const NOTIFICATION_TIMEOUT = 60000; // 60 seconds

function manageNotifications(notificationId) {
  // Add new notification to queue
  notificationQueue.push(notificationId);
  
  // If we have more than MAX_NOTIFICATIONS, clear the oldest
  if (notificationQueue.length > MAX_NOTIFICATIONS) {
    const oldestId = notificationQueue.shift();
    chrome.notifications.clear(oldestId, function(wasCleared) {
      console.log("Cleared oldest notification:", oldestId, wasCleared);
    });
  }
  
  // Auto-clear this notification after timeout
  setTimeout(function() {
    chrome.notifications.clear(notificationId, function(wasCleared) {
      console.log("Auto-cleared notification after timeout:", notificationId, wasCleared);
      // Remove from queue
      const index = notificationQueue.indexOf(notificationId);
      if (index > -1) {
        notificationQueue.splice(index, 1);
      }
    });
  }, NOTIFICATION_TIMEOUT);
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function getRectFromTab(tabId) {
  return await chrome.tabs.sendMessage(tabId, { type: "GET_XPATH_RECT" });
}

async function captureVisible() {
  return await chrome.tabs.captureVisibleTab(undefined, { format: "png" });
}

async function cropDataUrl(dataUrl, rect) {
  try {
    const dpr = rect.dpr || 1;
    const sx = Math.max(0, Math.round(rect.left * dpr));
    const sy = Math.max(0, Math.round(rect.top * dpr));
    const sw = Math.max(1, Math.round(rect.width * dpr));
    const sh = Math.max(1, Math.round(rect.height * dpr));

    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const imageBitmap = await createImageBitmap(blob);
    
    const canvas = new OffscreenCanvas(sw, sh);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(imageBitmap, sx, sy, sw, sh, 0, 0, sw, sh);
    
    const croppedBlob = await canvas.convertToBlob({ type: "image/png" });
    
    return new Promise(function(resolve, reject) {
      const reader = new FileReader();
      reader.onloadend = function() {
        resolve(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(croppedBlob);
    });
  } catch (e) {
    console.error("Crop error:", e);
    throw e;
  }
}

async function postToN8n(payload) {
  const storage = await chrome.storage.sync.get({ webhookUrl: "" });
  const webhookUrl = storage.webhookUrl;
  
  if (!webhookUrl) {
    throw new Error("Webhook URL not set in Options");
  }
  
  console.log("Sending to n8n:", webhookUrl);
  
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  
  if (!res.ok) {
    const errorText = await res.text();
    console.error("n8n error:", res.status, errorText);
    throw new Error("n8n webhook failed");
  }
  
  const responseText = await res.text();
  console.log("n8n response:", responseText);
  
  try {
    return JSON.parse(responseText);
  } catch (e) {
    return { raw: responseText };
  }
}

function showNotification(data) {
  console.log("showNotification called with data:", data);
  
  const result = data.result || data;
  console.log("Extracted result:", result);
  
  const transparentIcon = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  
  if (result.error) {
    console.log("Showing ERROR notification");
    const errorMsg = result.description || result.raw || result.error || "Unknown error";
    const titleText = result.error === "NO_QUESTION_FOUND" ? "No Question Found" : "Processing Error";
    const messageText = String(errorMsg).substring(0, 200) || "No details available";
    
    console.log("Creating error notification with:", { title: titleText, message: messageText });
    
    chrome.notifications.create({
      type: "basic",
      iconUrl: transparentIcon,
      title: titleText,
      message: messageText,
      priority: 2
    }, function(notificationId) {
      if (chrome.runtime.lastError) {
        console.error("Notification error:", chrome.runtime.lastError);
      } else {
        console.log("Error notification created with ID:", notificationId);
        manageNotifications(notificationId);
      }
    });
    return;
  }
  
  console.log("Showing SUCCESS notification");
  const answer = result.answer_label || "?";
  const answerText = result.answer_text || "Unknown";
  const confidence = result.confidence ? String(Math.round(result.confidence * 100)) + "%" : "N/A";
  const explanation = result.explanation || "No explanation";
  
  console.log("Answer details:", { answer, answerText, confidence });
  
  const titleText = "MCQ Answer: " + answer;
  const messageText = "Answer: " + answer + " - " + answerText + "\n\nConfidence: " + confidence + "\n\n" + explanation;
  
  console.log("Creating success notification with:", { title: titleText, messageLength: messageText.length });
  
  chrome.notifications.create({
    type: "basic",
    iconUrl: transparentIcon,
    title: titleText,
    message: messageText,
    priority: 2,
    requireInteraction: false
  }, function(notificationId) {
    if (chrome.runtime.lastError) {
      console.error("Notification error:", chrome.runtime.lastError);
    } else {
      console.log("Success notification created with ID:", notificationId);
      manageNotifications(notificationId);
    }
  });
}

chrome.commands.onCommand.addListener(async function(command) {
  if (command !== "capture-xpath-region") {
    return;
  }

  console.log("Hotkey triggered");

  try {
    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      throw new Error("No active tab");
    }
    
    console.log("Active tab:", tab.url);

    const rectResp = await getRectFromTab(tab.id);
    
    if (!rectResp || !rectResp.ok || !rectResp.rect) {
      throw new Error("No matching element found");
    }
    
    console.log("Got rect:", rectResp.rect);

    const shot = await captureVisible();
    console.log("Captured screenshot");
    
    const cropped = await cropDataUrl(shot, rectResp.rect);
    console.log("Cropped image");

    const payload = {
      source: "xpath-highlighter",
      pageUrl: rectResp.url,
      capturedAt: new Date().toISOString(),
      expr: rectResp.rect.expr || null,
      imageDataUrl: cropped
    };

    console.log("Posting to n8n...");
    const result = await postToN8n(payload);
    console.log("Success:", result);
    
    showNotification(result);

  } catch (e) {
    console.error("Failed:", e);
    
    const errorMessage = String(e.message || "Unknown error");
    const transparentIcon = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    
    console.log("Creating catch-block notification with:", errorMessage);
    
    chrome.notifications.create({
      type: "basic",
      iconUrl: transparentIcon,
      title: "Capture Failed",
      message: errorMessage,
      priority: 2
    }, function(notificationId) {
      if (chrome.runtime.lastError) {
        console.error("Catch notification error:", chrome.runtime.lastError);
      } else {
        manageNotifications(notificationId);
      }
    });
  }
});

console.log("XPath Highlighter loaded");