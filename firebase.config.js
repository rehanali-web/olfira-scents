(function () {
  "use strict";

  if (!window.firebase) {
    return;
  }

  var firebaseConfig = {
    apiKey: "AIzaSyBW5Dpm30oGRNFxmlxHDDGnWs4QO1AZe7c",
    authDomain: "olfira-scents.firebaseapp.com",
    databaseURL: "https://olfira-scents-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "olfira-scents",
    storageBucket: "olfira-scents.firebasestorage.app",
    messagingSenderId: "921089740644",
    appId: "1:921089740644:web:7b23dc8d2431b2d4bd3471",
    measurementId: "G-RWC3JZEB6F"
  };

  
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
})();
