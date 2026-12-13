import api from "@/api/client.js";

const data = (request) => request.then((response) => response.data);

export const getProfile = () => data(api.get("/users/profile"));
export const updateProfile = (payload) =>
  data(api.put("/users/profile", payload));
export const removeAvatar = () =>
  data(api.delete("/users/profile/avatar"));
export const uploadAvatar = (file, onProgress) => {
  const formData = new FormData();
  formData.append("avatar", file, file.name || "avatar.jpg");
  if (typeof XMLHttpRequest === "undefined") {
    return data(api.post("/users/profile/avatar", formData));
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/backend/users/profile/avatar");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (typeof onProgress === "function") onProgress(100);
        resolve(parsed);
      } catch {
        reject(new Error("Unexpected server response"));
      }
    };
    xhr.onerror = () => reject(new Error("Unable to reach server during upload"));
    xhr.send(formData);
  });
};
export const getAddresses = () => data(api.get("/users/addresses"));
export const saveAddress = (id, payload) =>
  data(
    api[id ? "put" : "post"](
      id ? `/users/addresses/${id}` : "/users/addresses",
      payload,
    ),
  );
export const deleteAddress = (id) => data(api.delete(`/users/addresses/${id}`));
export const getReturns = () => data(api.get("/returns/my"));
export const requestReturn = (payload) => data(api.post("/returns", payload));
export const getTransactions = () => data(api.get("/payments/my-transactions"));
export const changePassword = (payload) =>
  data(api.put("/auth/change-password", payload));
