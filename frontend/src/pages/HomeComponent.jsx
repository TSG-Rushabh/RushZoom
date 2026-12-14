
import React from "react";
import withAuth from "../utils/withAuth";

 function HomeComponent() {
  return (
    <div>
      <h1>Welcome to the Home Page</h1>
      
    </div>
  );
}
export default withAuth(HomeComponent);