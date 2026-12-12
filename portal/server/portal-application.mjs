import{startCoreService}from'../packages/agent-setup/core-service.mjs';
import{PortalChatServer}from'./chat-server.mjs';
/** Product lifecycle. Constructors receive trusted installation adapters, never tenant globals. */
export class PortalApplication {
 #options;#runtime=null;#mode;#starting=null;
 constructor({mode='core',...options}={}){if(!['core','full'].includes(mode))throw Error('Select a supported portal runtime');this.#mode=mode;this.#options={...options};}
 get running(){return this.#runtime!==null;}
 get mode(){return this.#mode;}
 async start(){if(this.#runtime)return this;if(this.#starting)return this.#starting;this.#starting=(async()=>{if(this.#mode==='core')this.#runtime=await startCoreService(this.#options);else{const{port=0,...config}=this.#options;const full=new PortalChatServer(config);try{await new Promise((resolve,reject)=>{full.server.once('error',reject);full.server.listen(port,'127.0.0.1',()=>{full.server.removeListener('error',reject);resolve();});});this.#runtime=full;}catch(e){await full.close();throw e;}}return this;})();try{return await this.#starting;}finally{this.#starting=null;}}
 get address(){if(!this.#runtime)return null;return this.#mode==='core'?{host:this.#runtime.host,port:this.#runtime.port}:this.#runtime.server.address();}
 async close(){if(this.#starting)await this.#starting;const current=this.#runtime;this.#runtime=null;if(current)await current.close();}
}
