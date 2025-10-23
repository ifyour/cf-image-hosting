const fileInput = document.querySelector("#fileInput");
const uploadStatus = document.querySelector("#uploadStatus");
const fullWindow = document.querySelector(".full-window");

document.addEventListener("paste", onFilePaste);
fullWindow.addEventListener("drop", onFileDrop);
fileInput.addEventListener("change", onFileChange);

function onFileChange() {
  const file = fileInput.files[0];
  if (file) handleUpload(file);
}

function onFileDrop(event) {
  event.preventDefault();
  let files = event.dataTransfer.files;
  for (let i = 0; i < files.length; i++) {
    handleUpload(files[i]);
  }
}

function onFilePaste(event) {
  const items = (event.clipboardData || event.originalEvent.clipboardData)
    .items;
  for (let index in items) {
    const item = items[index];
    if (item.kind === "file") {
      const blob = item.getAsFile();
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Data = event.target.result.split(",")[1];
        const dataType = event.target.result.split(";")[0];
        const fileType = dataType.split(":")[1];
        const data = window.atob(base64Data);
        const ia = new Uint8Array(data.length);
        for (let i = 0; i < data.length; i++) {
          ia[i] = data.charCodeAt(i);
        }
        const blob = new Blob([ia.buffer], { type: fileType });
        const file = new File([blob], "screenshot.jpg", { type: fileType });
        handleUpload(file);
      };
      reader.readAsDataURL(blob);
    }
  }
}

function onFileUrlCopy() {
  const imageUrl = document.querySelector("#imageUrl");
  navigator.clipboard
    .writeText(imageUrl.value)
    .then(() => {
      document.querySelector(".copy-btn").textContent = "Copied ✨";
      setTimeout(() => {
        document.querySelector(".copy-btn").textContent = "Copy";
      }, 1000);
    })
    .catch((error) => {
      console.error("Failed to copy URL", error);
    });
}

function handleCompressFile(file) {
  const maxFileSize = 5 * 1024 * 1024; // 5MB
  return new Promise((resolve) => {
    if (file.size <= maxFileSize || !file.type.startsWith("image")) {
      resolve(file);
    } else {
      imageCompression(file, { maxSizeMB: 5 })
        .then((compressedFile) => {
          resolve(compressedFile);
        })
        .catch((error) => {
          console.error(">> imageCompression error", error);
          resolve(file);
        });
    }
  });
}

function handleUpload(file) {
  const ENDPOINTS = [window.TELEGRAPH_HOST || 'https://telegra.ph', 'https://graph.org'];

  document.querySelector(".upload-text").textContent = "Uploading...";
  document.querySelector(".spinner-grow").classList.remove("d-none");

  handleCompressFile(file).then(async (compressedFile) => {
    const formData = new FormData();
    formData.append("file", compressedFile);

    let lastErr;
    for (const host of ENDPOINTS) {
      try {
        const res = await fetch(host + "/upload", { method: "POST", body: formData });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();               // 例如 [{ src: "/file/abcd.png" }]
        const path = data && data[0] && data[0].src;
        if (!path) throw new Error("no src returned");

        const src = host + path;                     // => https://telegra.ph/file/abcd.png

        uploadStatus.innerHTML = `
          <div class="alert alert-success text-center">Successful 🥳</div>
          <div class="input-group" style="margin-bottom: 10px">
            <input type="text" class="form-control" id="imageUrl" value="${src}">
            <div class="input-group-append">
              <button class="btn btn-outline-secondary copy-btn" type="button">Copy</button>
            </div>
          </div>
          ${
            file.type.startsWith("video")
              ? `<video src="${src}" class="img-fluid mb-3" controls></video>`
              : `<img src="${src}" class="img-fluid mb-3" alt="Uploaded Image">`
          }
        `;
        document.querySelector(".copy-btn").addEventListener("click", onFileUrlCopy);
        return; // 成功后就不再重试
      } catch (e) {
        lastErr = e; // 换下一个端点继续
      }
    }

    uploadStatus.innerHTML = `
      <div class="alert alert-danger">Upload failed: ${(lastErr && (lastErr.message || lastErr)) || "Please try again."}</div>
    `;
  }).finally(() => {
    document.querySelector(".upload-text").textContent = "Upload Again";
    document.querySelector(".spinner-grow").classList.add("d-none");
  });
}
