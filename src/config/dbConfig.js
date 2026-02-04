const serverConfig=require('./serverConfig')
const mongoose=require('mongoose')

const connectDB=async()=>{
    try{
        await mongoose.connect('mongodb+srv://ashishkaushik2025:754odfkFw3dVvOWl@onway.xle55rj.mongodb.net/?retryWrites=true&w=majority&appName=OnWay')
        console.log('Database connected successfully')
    }catch(err){
        console.log('Database connection failed')
        console.log(err)
        process.exit(1)
    };
}

module.exports=connectDB