const app=require('./src/app');const express=require('express');
app.use(express.static('public'));
app.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
